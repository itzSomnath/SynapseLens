/**
 * SynapseLens — Google Sheets Web App
 *
 * WHAT THIS DOES
 * 1. Logs website form submissions as rows in your Google Sheet:
 *    Accounts, Partner Applications, Quote Requests.
 * 2. Sends verification-code emails via Gmail for:
 *    - Client "Forgot Password"
 *    - Partner sign in / registration (no passwords — email OTP only)
 *
 * All emails send from whichever Gmail account owns this script. Set this
 * up under synapselens2025@gmail.com (see the setup note further below)
 * so emails come from that address directly — no alias needed.
 *
 * SETUP / REDEPLOY (do this every time you change this file)
 * 1. Open your SynapseLens Google Sheet → Extensions → Apps Script.
 * 2. Select all existing code in the editor, delete it, paste this whole file in.
 * 3. Save (disk icon / Ctrl+S).
 * 4. Deploy → Manage deployments → click the pencil/edit icon on your
 *    existing deployment → Version: "New version" → Deploy.
 *    (Just saving is NOT enough — a live deployment keeps running old code
 *    until you push a new version through this exact path.)
 * 5. The Web app URL stays the same — no need to update it in the website files.
 *
 * TESTING THIS SCRIPT DIRECTLY (recommended first step if emails aren't arriving)
 * 1. In the function dropdown at the top of the editor (next to the Debug/Run
 *    icons), select "testEmailToMyself".
 * 2. Change YOUR_EMAIL_HERE below to your own email address first.
 * 3. Click Run. Approve any permission prompt.
 * 4. Check your inbox (and spam folder). If this doesn't arrive, the problem
 *    is with Gmail sending/permissions, not with the website — see the
 *    Troubleshooting notes at the bottom of this file.
 */

// ── Your live site's URL ─────────────────────────────────────────────
// Fill this in once your site is hosted somewhere real (GitHub Pages,
// Netlify, Vercel, your own domain, etc.) so the buttons in emails actually
// link back to your site. Leave as-is if you're still testing locally —
// the buttons will just not be clickable links until this is set.
var SITE_URL = "https://itzsomnath.github.io/SynapseLens";

function testEmailToMyself() {
  var myEmail = "YOUR_EMAIL_HERE"; // ← change this to your own email, then Run
  GmailApp.sendEmail(myEmail, "Test from SynapseLens script", "If you got this, Gmail sending works correctly from this script.");
}

function testWelcomeEmailToMyself() {
  var myEmail = "YOUR_EMAIL_HERE"; // ← change this to your own email, then Run
  sendClientWelcomeEmail({ name: "Test Client", email: myEmail });
  Logger.log("testWelcomeEmailToMyself finished — check your inbox (and Spam), and check Executions for any errors.");
}

function doPost(e) {
  try {
    var data = JSON.parse(e.postData.contents);

    // Only the SynapseLens database may use this script (it sends email from
    // your Gmail). Set the secret once: Project Settings (gear icon) →
    // Script Properties → Add property: SL_SECRET = <value from
    // Backend/.env.secrets, line SL_MAIL_SECRET>. Then redeploy.
    var expectedSecret = PropertiesService.getScriptProperties().getProperty('SL_SECRET');
    if (expectedSecret && data.secret !== expectedSecret) {
      return jsonResponse({ status: 'error', message: 'Unauthorized' });
    }
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var timestamp = new Date();
    var sheet, row;

    if (data.formType === 'account') {
      try {
        sheet = ss.getSheetByName('Accounts');
        if (sheet) {
          sheet.appendRow([data.name || '', data.email || '', data.phone || '', timestamp, '']);
        } else {
          logDebug('doPost:account', 'Sheet tab "Accounts" not found — skipped sheet log, still sending email.');
        }
      } catch (sheetErr) {
        logDebug('doPost:account:sheetError', sheetErr.message);
      }
      sendClientWelcomeEmail(data);
      return jsonResponse({ status: 'success' });
    } else if (data.formType === 'partner') {
      try {
        sheet = ss.getSheetByName('Partner Applications');
        if (sheet) {
          sheet.appendRow([data.companyName || '', data.ownerName || '', data.city || '', data.phone || '', data.experience || '', 'Pending', timestamp, '']);
        } else {
          logDebug('doPost:partner', 'Sheet tab "Partner Applications" not found — skipped sheet log, still sending email.');
        }
      } catch (sheetErr) {
        logDebug('doPost:partner:sheetError', sheetErr.message);
      }
      sendPartnerWelcomeEmail(data);
      notifyExistingClientsOfNewPartner(data, ss);
      return jsonResponse({ status: 'success' });
    } else if (data.formType === 'quote') {
      sheet = ss.getSheetByName('Quote Requests');
      row = [data.company || '', data.name || '', data.phone || '', data.eventDate || '', data.message || '', 'New', timestamp];
    } else if (data.formType === 'sendOtp') {
      return handleSendOtp(data);
    } else if (data.formType === 'notify') {
      return handleNotify(data);
    } else {
      return jsonResponse({ status: 'error', message: 'Unknown formType' });
    }

    if (!sheet) {
      return jsonResponse({ status: 'error', message: 'Sheet tab not found: check tab names match exactly.' });
    }

    sheet.appendRow(row);
    return jsonResponse({ status: 'success' });
  } catch (err) {
    logDebug('doPost:catch', err.message);
    return jsonResponse({ status: 'error', message: err.message });
  }
}

function handleSendOtp(data) {
  var email = data.email || '';
  var code = data.code || '';
  var purpose = data.purpose || 'verify your account';

  if (!email || !code) {
    return jsonResponse({ status: 'error', message: 'Email and code are required.' });
  }

  var subject = 'Your SynapseLens verification code';
  var body =
    'Hi,\n\n' +
    'Your verification code to ' + purpose + ' is:\n\n' +
    '    ' + code + '\n\n' +
    'This code is valid for 10 minutes and can only be used once. If you didn\'t request this, you can ignore this email.\n\n' +
    '— SynapseLens';

  var codeDigitsHtml = code.split('').map(function (d) {
    return '<span style="display:inline-block; width:36px; height:44px; line-height:44px; background:#FAF8F3; border:1px solid #eee; border-radius:8px; margin:0 3px; font-family:\'Courier New\',monospace; font-size:22px; font-weight:bold; color:#0B0B0C;">' + d + '</span>';
  }).join('');

  var inner =
    '<div style="padding:40px 32px 8px; text-align:center;">' +
      '<div style="font-size:20px; font-weight:bold; color:#0B0B0C; margin-bottom:4px;">Please verify to ' + purpose + '</div>' +
      '<div style="font-size:13.5px; color:#8C8579; margin-bottom:26px;">Enter this code to continue on SynapseLens.</div>' +
      '<div style="margin-bottom:26px;">' + codeDigitsHtml + '</div>' +
      '<div style="text-align:left; background:#FAF8F3; border-radius:10px; padding:16px 18px; font-size:13px; color:#4A4640; line-height:1.6;">' +
        'This code is valid for <strong>10 minutes</strong> and can only be used once.<br>' +
        '<strong>Please don\'t share this code with anyone</strong> — SynapseLens will never ask for it by phone or email.' +
      '</div>' +
    '</div>' +
    '<div style="padding:0 32px 32px; text-align:center; font-size:12px; color:#8C8579;">' +
      'You\'re receiving this email because a verification code was requested for this address on SynapseLens. If this wasn\'t you, you can safely ignore this email.' +
    '</div>';

  try {
    GmailApp.sendEmail(email, subject, body, { name: 'SynapseLens Support', htmlBody: emailShell(inner) });
    return jsonResponse({ status: 'success' });
  } catch (err) {
    return jsonResponse({ status: 'error', message: 'Email send failed: ' + err.message });
  }
}

function handleNotify(data) {
  var toEmail = data.toEmail || '';
  var subject = data.subject || 'SynapseLens notification';
  var body = data.body || '';

  if (!toEmail) {
    return jsonResponse({ status: 'error', message: 'toEmail is required.' });
  }

  try {
    GmailApp.sendEmail(toEmail, subject, body, { name: 'SynapseLens' });
    return jsonResponse({ status: 'success' });
  } catch (err) {
    return jsonResponse({ status: 'error', message: 'Email send failed: ' + err.message });
  }
}

function logDebug(context, message) {
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName('Debug Log');
    if (!sheet) {
      sheet = ss.insertSheet('Debug Log');
      sheet.appendRow(['Timestamp', 'Context', 'Message']);
    }
    sheet.appendRow([new Date(), context, message]);
  } catch (e) {
    // If even logging fails, there's nothing more we can do here.
  }
}

function emailShell(innerHtml) {
  return '<div style="background:#FAF8F3; padding:32px 16px; font-family:Arial, Helvetica, sans-serif;">' +
    '<div style="max-width:600px; margin:0 auto; background:#ffffff; border-radius:18px; overflow:hidden; box-shadow:0 20px 50px -25px rgba(11,11,12,0.35);">' +
      '<div style="padding:28px 0 10px; text-align:center; background:#FAF8F3;">' +
        '<img src="' + SITE_URL + '/media/photos/synapselens-icon.png" alt="SynapseLens" style="height:52px; width:auto;">' +
      '</div>' +
      innerHtml +
      '<div style="height:4px; background:linear-gradient(90deg,#C6A15B,#0B0B0C 60%);"></div>' +
      '<div style="background:#0B0B0C; padding:32px; text-align:center;">' +
        '<div style="color:#FAF8F3; font-size:18px; font-weight:bold; margin-bottom:6px;">SynapseLens</div>' +
        '<div style="color:#8C8579; font-size:12px; margin-bottom:18px;">Bringing Moments to the Right Lens</div>' +
        '<div style="margin-bottom:18px;">' +
          '<span style="display:inline-block; width:28px; height:28px; border-radius:50%; background:rgba(250,248,243,0.08); color:#E8CD8A; font-size:12px; line-height:28px; margin:0 4px;">f</span>' +
          '<span style="display:inline-block; width:28px; height:28px; border-radius:50%; background:rgba(250,248,243,0.08); color:#E8CD8A; font-size:12px; line-height:28px; margin:0 4px;">@</span>' +
          '<span style="display:inline-block; width:28px; height:28px; border-radius:50%; background:rgba(250,248,243,0.08); color:#E8CD8A; font-size:12px; line-height:28px; margin:0 4px;">&#9654;</span>' +
        '</div>' +
        '<div style="color:#8C8579; font-size:11px;">&copy; 2026 SynapseLens. All rights reserved.<br>Durgapur, West Bengal, India</div>' +
      '</div>' +
    '</div>' +
  '</div>';
}

function notifyExistingClientsOfNewPartner(partnerData, ss) {
  try {
    var sheet = ss.getSheetByName('Accounts');
    if (!sheet) return;
    var lastRow = sheet.getLastRow();
    if (lastRow < 5) return; // no client rows yet (headers occupy the first few rows)

    var values = sheet.getRange(5, 1, lastRow - 4, 2).getValues(); // columns: Name, Email
    var companyName = partnerData.companyName || 'A new photography company';
    var city = partnerData.city || '';
    var partnerOwnEmail = String(partnerData.email || '').trim().toLowerCase();
    var alreadyEmailed = {};

    for (var i = 0; i < values.length; i++) {
      var clientName = values[i][0];
      var clientEmail = values[i][1];
      if (!clientEmail) continue;
      var emailKey = String(clientEmail).trim().toLowerCase();
      if (emailKey === partnerOwnEmail) continue; // never send the "a company joined" email to the company that just joined
      if (alreadyEmailed[emailKey]) continue; // never email the same address twice, even if the sheet has duplicate rows
      alreadyEmailed[emailKey] = true;

      var subject = companyName + ' just joined SynapseLens!';
      var plain = 'Hi ' + (clientName ? clientName.split(' ')[0] : 'there') + ',\n\n' +
        companyName + (city ? ' (' + city + ')' : '') + ' has just joined SynapseLens. Log in and add your event details to request a quote and book them.\n\n— SynapseLens';
      var inner =
        '<div style="background:linear-gradient(135deg,#0B0B0C,#201c17); padding:36px 32px; text-align:center;">' +
          '<div style="color:#C6A15B; font-size:12px; letter-spacing:2px; text-transform:uppercase; margin-bottom:10px;">New Partner Alert</div>' +
          '<div style="color:#FAF8F3; font-size:24px; font-weight:bold;">' + companyName + ' just joined!</div>' +
        '</div>' +
        '<div style="padding:32px;">' +
          '<p style="color:#4A4640; font-size:14.5px; line-height:1.7; margin:0 0 24px;">' +
            'Hi ' + (clientName ? clientName.split(' ')[0] : 'there') + ', a new verified photography company' +
            (city ? ' in ' + city : '') + ' just joined SynapseLens. Log in, add your event details, and request a quote to book them.' +
          '</p>' +
          '<div style="text-align:center;">' +
            '<a href="' + SITE_URL + '/index.html#browse" style="display:inline-block; background:#0B0B0C; color:#FAF8F3; padding:13px 28px; border-radius:100px; font-size:14px; font-weight:bold; text-decoration:none;">View ' + companyName + ' →</a>' +
          '</div>' +
        '</div>';

      try {
        GmailApp.sendEmail(clientEmail, subject, plain, { name: 'SynapseLens', htmlBody: emailShell(inner) });
      } catch (sendErr) {
        logDebug('notifyExistingClientsOfNewPartner', 'Failed for ' + clientEmail + ': ' + sendErr.message);
      }
    }
  } catch (err) {
    logDebug('notifyExistingClientsOfNewPartner', err.message);
  }
}

function sendPartnerWelcomeEmail(data) {
  var name = data.ownerName || data.companyName || 'there';
  var inner =
    '<div style="background:linear-gradient(135deg,#0B0B0C,#201c17); padding:40px 32px; text-align:center;">' +
      '<div style="color:#C6A15B; font-size:12px; letter-spacing:2px; text-transform:uppercase; margin-bottom:10px;">Partner Portal</div>' +
      '<div style="color:#FAF8F3; font-size:28px; font-weight:bold;">Welcome to SynapseLens</div>' +
    '</div>' +
    '<div style="padding:36px 32px;">' +
      '<p style="color:#C6A15B; font-size:15px; font-weight:bold; margin:0 0 12px;">Hello ' + name + ',</p>' +
      '<p style="color:#4A4640; font-size:14.5px; line-height:1.7; margin:0 0 28px;">' +
        'Thank you for registering <strong>' + (data.companyName || 'your company') + '</strong> with SynapseLens. ' +
        "We're excited to help clients discover your work and book you directly through the platform." +
      '</p>' +
      '<table width="100%" cellpadding="0" cellspacing="0"><tr>' +
        '<td width="33%" style="padding:6px;"><div style="background:#FAF8F3; border-radius:12px; padding:20px; text-align:center;">' +
          '<div style="font-size:26px;">&#128100;</div>' +
          '<div style="font-weight:bold; font-size:13.5px; margin:10px 0 6px; color:#0B0B0C;">Manage Your Profile</div>' +
          '<div style="font-size:12px; color:#8C8579;">Update your logo, pricing and details anytime.</div>' +
        '</div></td>' +
        '<td width="33%" style="padding:6px;"><div style="background:#FAF8F3; border-radius:12px; padding:20px; text-align:center;">' +
          '<div style="font-size:26px;">&#128194;</div>' +
          '<div style="font-weight:bold; font-size:13.5px; margin:10px 0 6px; color:#0B0B0C;">Get Booked</div>' +
          '<div style="font-size:12px; color:#8C8579;">Receive quote requests directly from clients.</div>' +
        '</div></td>' +
        '<td width="33%" style="padding:6px;"><div style="background:#FAF8F3; border-radius:12px; padding:20px; text-align:center;">' +
          '<div style="font-size:26px;">&#128200;</div>' +
          '<div style="font-weight:bold; font-size:13.5px; margin:10px 0 6px; color:#0B0B0C;">Grow Your Business</div>' +
          '<div style="font-size:12px; color:#8C8579;">Track requests, bookings and revenue in one place.</div>' +
        '</div></td>' +
      '</tr></table>' +
      '<div style="text-align:center; margin-top:32px;">' +
        '<a href="' + SITE_URL + '/partner-dashboard.html" style="display:inline-block; background:#0B0B0C; color:#FAF8F3; padding:13px 28px; border-radius:100px; font-size:14px; font-weight:bold; text-decoration:none;">Go to Your Dashboard →</a>' +
      '</div>' +
    '</div>';
  var plain = 'Hi ' + name + ', thank you for registering ' + (data.companyName || 'your company') +
    ' with SynapseLens. Log into your Partner Dashboard to manage your profile and receive quote requests.\n\n— SynapseLens';
  try {
    GmailApp.sendEmail(data.email, 'Welcome to SynapseLens, ' + (data.companyName || 'Partner') + '!', plain, {
      name: 'SynapseLens',
      htmlBody: emailShell(inner),
    });
  } catch (err) {
    logDebug('sendPartnerWelcomeEmail', 'Failed for ' + (data.email || 'unknown email') + ': ' + err.message);
  }
}

function sendClientWelcomeEmail(data) {
  var name = (data.name || 'there').split(' ')[0];
  var inner =
    '<div style="background:linear-gradient(135deg,#0B0B0C,#201c17); padding:40px 32px; text-align:center;">' +
      '<div style="color:#C6A15B; font-size:12px; letter-spacing:2px; text-transform:uppercase; margin-bottom:10px;">India\'s Verified Photography Marketplace</div>' +
      '<div style="color:#FAF8F3; font-size:28px; font-weight:bold;">Welcome to SynapseLens!</div>' +
    '</div>' +
    '<div style="padding:36px 32px;">' +
      '<p style="color:#4A4640; font-size:14.5px; line-height:1.7; margin:0 0 28px;">' +
        'Hi ' + name + ', we\'re thrilled to have you with us. Get ready to browse verified photography ' +
        'companies, compare real portfolios, and book your next shoot — all in one place.' +
      '</p>' +
      '<div style="text-align:center; margin-bottom:32px;">' +
        '<a href="' + SITE_URL + '/index.html#browse" style="display:inline-block; background:#0B0B0C; color:#FAF8F3; padding:13px 28px; border-radius:100px; font-size:14px; font-weight:bold; text-decoration:none;">Start Browsing Companies →</a>' +
      '</div>' +
      '<div style="text-align:center; font-weight:bold; font-size:15px; color:#0B0B0C; margin-bottom:20px;">What Happens Next?</div>' +
      '<table width="100%" cellpadding="0" cellspacing="0"><tr>' +
        '<td width="25%" style="padding:6px; text-align:center;">' +
          '<div style="font-size:22px;">&#128269;</div>' +
          '<div style="font-weight:bold; font-size:12.5px; margin:8px 0 4px; color:#0B0B0C;">Search &amp; Compare</div>' +
          '<div style="font-size:11px; color:#8C8579;">Filter by city, category and budget.</div>' +
        '</td>' +
        '<td width="25%" style="padding:6px; text-align:center;">' +
          '<div style="font-size:22px;">&#128221;</div>' +
          '<div style="font-weight:bold; font-size:12.5px; margin:8px 0 4px; color:#0B0B0C;">Request a Quote</div>' +
          '<div style="font-size:11px; color:#8C8579;">Get tailored pricing from companies.</div>' +
        '</td>' +
        '<td width="25%" style="padding:6px; text-align:center;">' +
          '<div style="font-size:22px;">&#128179;</div>' +
          '<div style="font-weight:bold; font-size:12.5px; margin:8px 0 4px; color:#0B0B0C;">Book &amp; Pay Advance</div>' +
          '<div style="font-size:11px; color:#8C8579;">Confirm your shoot securely.</div>' +
        '</td>' +
        '<td width="25%" style="padding:6px; text-align:center;">' +
          '<div style="font-size:22px;">&#128247;</div>' +
          '<div style="font-weight:bold; font-size:12.5px; margin:8px 0 4px; color:#0B0B0C;">Shoot &amp; Deliver</div>' +
          '<div style="font-size:11px; color:#8C8579;">Your team shoots and delivers on time.</div>' +
        '</td>' +
      '</tr></table>' +
      '<div style="background:#FAF8F3; border-radius:12px; padding:22px; margin-top:28px; text-align:center;">' +
        '<div style="font-weight:bold; font-size:14px; color:#0B0B0C; margin-bottom:6px;">Your Story Matters &#9825;</div>' +
        '<div style="font-size:12.5px; color:#4A4640; line-height:1.6;">At SynapseLens, we don\'t just connect you to photographers — we help you find the right lens for every memory.</div>' +
      '</div>' +
    '</div>';
  var plain = 'Hi ' + name + ', welcome to SynapseLens! Browse verified photography companies, compare portfolios, and book your shoot. Log in to get started.\n\n— SynapseLens';
  try {
    GmailApp.sendEmail(data.email, 'Welcome to SynapseLens, ' + name + '!', plain, {
      name: 'SynapseLens',
      htmlBody: emailShell(inner),
    });
  } catch (err) {
    logDebug('sendClientWelcomeEmail', 'Failed for ' + (data.email || 'unknown email') + ': ' + err.message);
  }
}

function jsonResponse(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

/**
 * TROUBLESHOOTING — if testEmailToMyself() above doesn't deliver:
 *
 * 1. Check the "Executions" panel (left sidebar, the icon that looks like
 *    lines with a play button) right after running the test. Click the
 *    entry — if it says "Failed", the error message tells you exactly
 *    what's wrong (usually a permissions/authorization issue).
 *
 * 2. If it says "Completed" but you still got no email:
 *    - Check Spam/Junk again, and also the "All Mail" folder in Gmail
 *      (some accounts auto-archive their own sent-to-self mail).
 *    - Check you're logged into the SAME Gmail account in your inbox as the
 *      one you deployed this script under (top-right profile icon on
 *      script.google.com should match the email you're checking).
 *    - Free Gmail accounts have a ~100 emails/day sending limit — unlikely
 *      to be hit yet, but worth ruling out if you tested many times.
 *
 * 3. If you see a permissions error mentioning "Authorization required":
 *    re-run Deploy → Manage deployments → edit → New version, and go
 *    through the Authorize access prompt again fully (Advanced → Go to
 *    project (unsafe) → Allow).
 */

/**
 * REQUIRED SETUP — MOVING THIS SCRIPT TO synapselens2025@gmail.com
 * ------------------------------------------------------------------
 * To send emails natively from synapselens2025@gmail.com (no alias, no
 * "via somnathlow789@gmail.com" note in the email header), this whole
 * Google Sheet + Apps Script needs to be OWNED by that account.
 *
 * Steps:
 * 1. While logged into somnathlow789@gmail.com, open the Google Sheet and
 *    click Share (top-right) → add synapselens2025@gmail.com as an Editor.
 * 2. Log out, log into synapselens2025@gmail.com instead (or use an
 *    incognito window signed into that account).
 * 3. Open the shared Sheet → File → Make a copy → save it to
 *    synapselens2025@gmail.com's own Drive. This copy is now fully owned
 *    by that account, tabs/formatting included.
 * 4. In that copy: Extensions → Apps Script → paste this whole Code.gs file
 *    in (delete any placeholder code first) → Save.
 * 5. Deploy → New deployment → Web app → Execute as: Me → Who has access:
 *    Anyone → Deploy → Authorize access (this authorizes
 *    synapselens2025@gmail.com, not the old account).
 * 6. Copy the new Web app URL you get after deploying.
 * 7. Send that new URL back so it can be updated in:
 *    js/script.js, login.html, and partner-login.html
 *    (each has a line like: const GOOGLE_SHEETS_ENDPOINT = "...";)
 *
 * After this, emails will show as sent directly from
 * synapselens2025@gmail.com — no aliasing involved.
 */

