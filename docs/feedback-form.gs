// Makes EVIE's feedback form in the Google account that runs it. Setup: README, "Feedback form".
// Run it once: each run makes another form. Nothing here asks for a name, an email address or health details.
function makeFeedbackForm() {
  var form = FormApp.create('EVIE feedback')
    .setDescription('Found a problem, or have an idea? EVIE is an early test, so both help.\n\n'
      + 'Please leave out names and health details. This isn’t for emergencies or medical questions.')
    .setConfirmationMessage('Thank you!')
    .setCollectEmail(false)
    .setLimitOneResponsePerUser(false) // a limit would make people sign in to Google
    .setAllowResponseEdits(false);

  form.addMultipleChoiceItem()
    .setTitle('What is it?')
    .setChoiceValues(['A problem', 'Something to add', 'Something else'])
    .setRequired(true);

  form.addListItem()
    .setTitle('Which part of EVIE?')
    .setChoiceValues([
      'Starting or joining a circle', 'The demo', 'Home', 'Seizure timer', 'Logging', 'Medications', 'Label scanner',
      'Care plan or Emergency info', 'Care summary or PDF', 'Schedule', 'Reminders', 'Goals', 'Support', 'How it looks', 'Not sure',
    ]);

  form.addParagraphTextItem()
    .setTitle('What happened, or what would you add?')
    .setHelpText('For a problem: what you tapped, and what you expected instead.')
    .setRequired(true);

  form.addMultipleChoiceItem()
    .setTitle('What are you using?')
    .setChoiceValues(['iPhone or iPad', 'Android', 'Computer']);

  form.addTextItem()
    .setTitle('Reddit username, if you’d like a reply');

  if (form.supportsAdvancedResponderPermissions()) form.setPublished(true);

  console.log('Put this in .env:\nVITE_FEEDBACK_FORM_URL=' + form.getPublishedUrl());
  console.log('Next: open the edit link, then Published > Manage > Responders > Anyone with the link.');
  console.log('To edit the form or read the answers:\n' + form.getEditUrl());
}
