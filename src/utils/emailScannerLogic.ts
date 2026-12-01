import type {
  EmailScanExtractedLink,
  EmailScanFlag,
  EmailScanHeuristicResult,
  EmailScanVerdict,
} from '../types/agri';

export interface ParsedRawEmail {
  senderName: string;
  senderEmail: string;
  replyTo: string;
  subject: string;
  body: string;
  attachments: string[];
}

export function parseRawEmailText(rawText: string): ParsedRawEmail {
  const normalized = String(rawText ?? '').replace(/\r\n/g, '\n');
  const lines = normalized.split('\n');

  let inHeaders = false;
  for (let i = 0; i < Math.min(25, lines.length); i++) {
    if (/^(From|Subject|To|Reply-To|Return-Path|Date|MIME-Version):/i.test(lines[i])) {
      inHeaders = true;
      break;
    }
  }

  if (!inHeaders) {
    return {
      senderName: '',
      senderEmail: '',
      replyTo: '',
      subject: '',
      body: normalized.trim(),
      attachments: [],
    };
  }

  let senderName = '';
  let senderEmail = '';
  let replyTo = '';
  let subject = '';
  let headerEndIndex = lines.length;
  const attachments: string[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.trim() === '') {
      headerEndIndex = i + 1;
      break;
    }

    const fromMatch = line.match(/^From:\s*(.+)$/i);
    if (fromMatch) {
      const val = fromMatch[1].trim();
      const angle = val.match(/^"?([^"<]*?)"?\s*<([^>]+)>$/);
      if (angle) {
        senderName = angle[1].trim();
        senderEmail = angle[2].trim().toLowerCase();
      } else {
        const emailOnly = val.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/);
        senderEmail = emailOnly ? emailOnly[0].toLowerCase() : val;
      }
      continue;
    }

    const replyMatch = line.match(/^Reply-To:\s*(.+)$/i);
    if (replyMatch) {
      const val = replyMatch[1].trim();
      const emailOnly = val.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/);
      replyTo = emailOnly ? emailOnly[0].toLowerCase() : val;
      continue;
    }

    const subjMatch = line.match(/^Subject:\s*(.+)$/i);
    if (subjMatch) {
      subject = subjMatch[1].trim();
    }
  }

  const bodyLines = lines.slice(headerEndIndex);
  const body = bodyLines.join('\n').trim();

  const filenameRegex = /filename\*?=["']?([^"';\n\r]+)["']?/gi;
  let fnMatch: RegExpExecArray | null;
  while ((fnMatch = filenameRegex.exec(normalized)) !== null) {
    if (fnMatch[1]) attachments.push(fnMatch[1].trim());
  }

  return {
    senderName,
    senderEmail,
    replyTo,
    subject,
    body: body || normalized.trim(),
    attachments: Array.from(new Set(attachments)),
  };
}

const TRUSTED_AGRI_AND_GOV_DOMAINS = [
  'gov.in',
  'nic.in',
  'pmkisan.gov.in',
  'enam.gov.in',
  'pmfby.gov.in',
  'soilhealth.dac.gov.in',
  'icar.org.in',
  'nabard.org',
  'sbi.co.in',
  'onlinesbi.sbi',
  'kisansetu',
  'google.com',
];

const URL_SHORTENERS = [
  'bit.ly',
  'tinyurl.com',
  't.co',
  'cutt.ly',
  'shorturl.at',
  'rb.gy',
  'is.gd',
  'ow.ly',
];

const DANGEROUS_EXTENSIONS = ['.exe', '.apk', '.bat', '.cmd', '.scr', '.vbs', '.js', '.jar', '.iso', '.msi', '.zip'];

export function extractUrlsFromText(text: string): EmailScanExtractedLink[] {
  const urlMatches = String(text ?? '').match(/https?:\/\/[^\s"'<>)\]]+/gi) || [];
  const uniqueUrls = Array.from(new Set(urlMatches.map((u) => u.replace(/[.,;!?]+$/, '')))).slice(0, 20);

  return uniqueUrls.map((rawUrl) => {
    let domain = '';
    try {
      domain = new URL(rawUrl).hostname.toLowerCase();
    } catch {
      domain = rawUrl.replace(/^https?:\/\//i, '').split('/')[0].toLowerCase();
    }

    if (/^\d{1,3}(\.\d{1,3}){3}$/.test(domain)) {
      return {
        url: rawUrl,
        domain,
        risk: 'high',
        reason: 'Raw IP address URL instead of an official organization domain.',
      };
    }

    if (domain.includes('xn--')) {
      return {
        url: rawUrl,
        domain,
        risk: 'high',
        reason: 'Punycode / homograph domain often used to spoof legitimate portals.',
      };
    }

    if (
      /(pmkisan|pm-kisan|kisan|kcc|sbi|nabard|pmfby|krishi)/i.test(domain) &&
      !domain.endsWith('.gov.in') &&
      !domain.endsWith('.nic.in') &&
      !domain.endsWith('.org.in') &&
      !domain.endsWith('.sbi') &&
      domain !== 'nabard.org'
    ) {
      return {
        url: rawUrl,
        domain,
        risk: 'high',
        reason: 'Lookalike agriculture/banking domain not hosted on official .gov.in or .nic.in infrastructure.',
      };
    }

    if (URL_SHORTENERS.some((s) => domain === s || domain.endsWith(`.${s}`))) {
      return {
        url: rawUrl,
        domain,
        risk: 'caution',
        reason: 'Shortened link hides final destination domain.',
      };
    }

    if (rawUrl.toLowerCase().startsWith('http://')) {
      return {
        url: rawUrl,
        domain,
        risk: 'caution',
        reason: 'Unencrypted HTTP link without TLS security.',
      };
    }

    if (TRUSTED_AGRI_AND_GOV_DOMAINS.some((t) => domain === t || domain.endsWith(`.${t}`))) {
      return {
        url: rawUrl,
        domain,
        risk: 'safe',
        reason: 'Matches official government or recognized agricultural domain suffix.',
      };
    }

    return {
      url: rawUrl,
      domain,
      risk: 'caution',
      reason: 'External third-party link — verify sender authenticity before signing in.',
    };
  });
}

const PHISHING_PATTERNS: { regex: RegExp; weight: number; title: string; detail: string }[] = [
  {
    regex: /\b(share|send|enter|confirm|verify)\b.{0,35}\b(otp|pin|cvv|mpin|atm\s*pin|password)\b/i,
    weight: 35,
    title: 'Requests Sensitive OTP / PIN / Password',
    detail: 'Legitimate government departments, banks, and KISAN SETU never ask you to share an OTP, PIN, or password via email.',
  },
  {
    regex: /\b(pm[\s-]?kisan|kcc|kisan credit card|pmfby|subsidy|yojana)\b.{0,60}\b(suspended|blocked|kyc\s*expired|update\s*kyc|last\s*chance|24\s*hours)\b/i,
    weight: 30,
    title: 'Urgent Govt Subsidy / KCC Suspension Threat',
    detail: 'Scammers impersonate PM-KISAN or KCC KYC suspension notices to steal Aadhaar, bank details, or money.',
  },
  {
    regex: /\b(registration\s*fee|processing\s*fee|advance\s*fee|token\s*money|security\s*deposit|pay\s*rs\.?\s*\d+\s*first|upi\s*collect|scan\s*qr\s*to\s*receive)\b/i,
    weight: 35,
    title: 'Advance-Fee / QR-Collect Scam Language',
    detail: 'Receiving crop payments or subsidies never requires paying an advance fee or scanning a UPI QR code.',
  },
  {
    regex: /\b(aadhaar|pan\s*card|bank\s*account\s*number|ifsc)\b.{0,45}\b(upload|reply|send|whatsapp|link)\b/i,
    weight: 22,
    title: 'Solicits Aadhaar / Bank Details Outside Official Portal',
    detail: 'Never transmit Aadhaar, PAN, or bank passbook photos over unverified email replies or unknown links.',
  },
  {
    regex: /\b(lottery|prize|jackpot|lucky\s*draw|million\s*dollars|inheritance|free\s*tractor)\b/i,
    weight: 30,
    title: 'Unrealistic Prize / Free Tractor Bait',
    detail: 'Fake prize or free tractor announcements are classic advance-fee phishing hooks.',
  },
  {
    regex: /\b(account\s*will\s*be\s*closed|legal\s*action\s*within|arrest\s*warrant|immediately\s*or\s*forfeit)\b/i,
    weight: 20,
    title: 'High-Pressure Intimidation Language',
    detail: 'Artificial countdowns and legal threats aim to pressure victims into acting without verifying.',
  },
];

export function analyzeEmailHeuristics(input: {
  senderName?: string;
  senderEmail?: string;
  replyTo?: string;
  subject?: string;
  body?: string;
  rawEml?: string;
  attachments?: string[];
}): EmailScanHeuristicResult {
  const parsed = input.rawEml ? parseRawEmailText(input.rawEml) : null;
  const senderEmail = (input.senderEmail || parsed?.senderEmail || '').trim().toLowerCase();
  const senderName = (input.senderName || parsed?.senderName || '').trim();
  const replyTo = (input.replyTo || parsed?.replyTo || '').trim().toLowerCase();
  const subject = (input.subject || parsed?.subject || '').trim();
  const body = (input.body || parsed?.body || '').trim();
  const attachments = Array.from(new Set([...(input.attachments || []), ...(parsed?.attachments || [])]));

  const combinedText = `${senderName}\n${subject}\n${body}`;
  const extractedLinks = extractUrlsFromText(combinedText);
  const flags: EmailScanFlag[] = [];
  let score = 0;

  // 1. Check Govt / Bank impersonation from free webmail domains
  const senderDomain = senderEmail.includes('@') ? senderEmail.split('@')[1] : '';
  const freeDomains = new Set(['gmail.com', 'yahoo.com', 'yahoo.in', 'outlook.com', 'hotmail.com', 'rediffmail.com', 'mail.ru']);
  if (
    senderDomain &&
    freeDomains.has(senderDomain) &&
    /\b(pm[\s-]?kisan|ministry\s*of\s*agriculture|govt|government|state\s*bank|sbi|nabard|kcc|fci|iffco)\b/i.test(
      `${senderName} ${subject} ${body}`,
    )
  ) {
    score += 32;
    flags.push({
      severity: 'high',
      title: 'Official Claim Sent From Free Personal Webmail',
      detail: `Sender claims to represent a government scheme or bank but uses "${senderDomain}" instead of ".gov.in" or an official institutional domain.`,
    });
  }

  // 2. Reply-To domain mismatch
  const replyDomain = replyTo.includes('@') ? replyTo.split('@')[1] : '';
  if (senderDomain && replyDomain && senderDomain !== replyDomain) {
    score += 22;
    flags.push({
      severity: 'medium',
      title: 'Reply-To Address Mismatch',
      detail: `Email displays sender domain "${senderDomain}" but directs replies to "${replyDomain}".`,
    });
  }

  // 3. Dangerous attachment extensions
  for (const file of attachments) {
    const lower = file.toLowerCase();
    if (DANGEROUS_EXTENSIONS.some((ext) => lower.endsWith(ext))) {
      score += 35;
      flags.push({
        severity: 'high',
        title: `Dangerous Attachment Type (${file})`,
        detail: 'Executable, Android APK, script, or archive attachments can install spyware or steal banking credentials.',
      });
    }
  }

  // 4. Risky URLs
  for (const link of extractedLinks) {
    if (link.risk === 'high') {
      score += 28;
      flags.push({
        severity: 'high',
        title: `High-Risk Lookalike or Unsafe URL (${link.domain})`,
        detail: link.reason,
      });
    } else if (link.risk === 'caution' && URL_SHORTENERS.some((s) => link.domain.endsWith(s))) {
      score += 14;
      flags.push({
        severity: 'medium',
        title: `Shortened Link Detected (${link.domain})`,
        detail: link.reason,
      });
    }
  }

  // 5. Pattern matches in content
  for (const pattern of PHISHING_PATTERNS) {
    if (pattern.regex.test(combinedText)) {
      score += pattern.weight;
      flags.push({
        severity: pattern.weight >= 30 ? 'high' : 'medium',
        title: pattern.title,
        detail: pattern.detail,
      });
    }
  }

  const boundedScore = Math.max(0, Math.min(100, score));
  const verdictHint: EmailScanVerdict =
    boundedScore >= 55 ? 'High-Risk Scam' : boundedScore >= 25 ? 'Suspicious' : 'Safe';

  return {
    heuristicScore: boundedScore,
    verdictHint,
    parsedSenderEmail: senderEmail,
    parsedReplyTo: replyTo,
    parsedSubject: subject,
    extractedLinks,
    flags,
  };
}
