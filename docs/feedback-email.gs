// Emails EVIE's feedback to whoever owns this script. Setup: README, "Feedback by email".
// Google allows a free account about 100 emails a day; past that, EVIE says it couldn't send.
function doPost(e) {
  var ok = false;
  try {
    var data = JSON.parse(e.postData.contents);
    var message = String(data.message || '').trim().slice(0, 2000);
    if (message) {
      var replyTo = String(data.replyTo || '').trim().slice(0, 200);
      var options = /^[^\s@,;<>]+@[^\s@,;<>]+$/.test(replyTo) ? { replyTo: replyTo } : {};
      MailApp.sendEmail(Session.getEffectiveUser().getEmail(), 'EVIE feedback', message + '\n\n' + String(data.version || '').slice(0, 100), options);
      ok = true;
    }
  } catch (err) {
    console.error(err);
  }
  return ContentService.createTextOutput(JSON.stringify({ ok: ok })).setMimeType(ContentService.MimeType.JSON);
}
