import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeEmailHeuristics,
  extractUrlsFromText,
  parseRawEmailText,
} from './emailScannerLogic';

test('parseRawEmailText extracts From, Reply-To, Subject, attachment filenames, and body from raw EML', () => {
  const raw = [
    'From: "PM-KISAN Verification Desk" <alerts-pmkisan@gmail.com>',
    'Reply-To: collector@fake-payout.xyz',
    'Subject: Urgent KYC Suspended - Update within 24 hours',
    'MIME-Version: 1.0',
    'Content-Disposition: attachment; filename="kyc_update_form.apk"',
    '',
    'Dear Farmer, your PM-KISAN installment is blocked. Click https://pmkisan-kyc-update.com/verify and enter OTP.',
  ].join('\n');

  const parsed = parseRawEmailText(raw);
  assert.equal(parsed.senderName, 'PM-KISAN Verification Desk');
  assert.equal(parsed.senderEmail, 'alerts-pmkisan@gmail.com');
  assert.equal(parsed.replyTo, 'collector@fake-payout.xyz');
  assert.equal(parsed.subject, 'Urgent KYC Suspended - Update within 24 hours');
  assert.deepEqual(parsed.attachments, ['kyc_update_form.apk']);
  assert.ok(parsed.body.includes('PM-KISAN installment'));
});

test('extractUrlsFromText flags lookalike govt domains, IP URLs, shorteners, and marks .gov.in safe', () => {
  const links = extractUrlsFromText(
    'Visit https://pmkisan.gov.in or phishing https://pmkisan-kyc-claim.top/login or http://192.168.1.50/pay or https://bit.ly/crop123',
  );
  const gov = links.find((l) => l.domain === 'pmkisan.gov.in');
  const lookalike = links.find((l) => l.domain === 'pmkisan-kyc-claim.top');
  const ipLink = links.find((l) => l.domain === '192.168.1.50');
  const shortLink = links.find((l) => l.domain === 'bit.ly');

  assert.equal(gov?.risk, 'safe');
  assert.equal(lookalike?.risk, 'high');
  assert.equal(ipLink?.risk, 'high');
  assert.equal(shortLink?.risk, 'caution');
});

test('analyzeEmailHeuristics detects PM-KISAN phishing scam and rates legitimate notice safe', () => {
  const phishing = analyzeEmailHeuristics({
    senderName: 'PM KISAN Subsidy Desk',
    senderEmail: 'pmkisan.support@gmail.com',
    replyTo: 'payout@evil-domain.ru',
    subject: 'PM-KISAN KYC expired - pay Rs. 500 registration fee first',
    body: 'Share your OTP and Aadhaar immediately on https://pm-kisan-verify-bonus.xyz within 24 hours or account blocked.',
    attachments: ['bonus_installer.apk'],
  });
  assert.equal(phishing.verdictHint, 'High-Risk Scam');
  assert.ok(phishing.heuristicScore >= 75);
  assert.ok(phishing.flags.length >= 4);

  const legitimate = analyzeEmailHeuristics({
    senderName: 'KVK Karnal Extension Advisory',
    senderEmail: 'advisory@icar.org.in',
    subject: 'Rabi Wheat Irrigation Advisory for November',
    body: 'Check soil moisture before CRI stage irrigation. Official guidance is posted on https://icar.org.in for district farmers.',
  });
  assert.equal(legitimate.verdictHint, 'Safe');
  assert.ok(legitimate.heuristicScore < 25);
});
