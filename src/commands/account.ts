type AccountMainForm = Xrm.Ext.Forms.account.main.Account.Form;

export async function showAccountName(primaryControl: Xrm.FormContext): Promise<void> {
  const form = primaryControl as AccountMainForm;
  const name = form.getAttribute('name')?.getValue()?.trim();
  await Xrm.Navigation.openAlertDialog({
    title: 'Account',
    text: name || 'Enter an account name first.',
  });
}

export async function showSavedAccountName(primaryControl: Xrm.FormContext): Promise<void> {
  const id = primaryControl.data.entity.getId()?.replace(/[{}]/g, '');
  let text = 'Save the account before checking its saved name.';

  if (id) {
    try {
      const account = await Xrm.WebApi.retrieveRecord('account', id, '?$select=name');
      text =
        typeof account.name === 'string' && account.name.trim()
          ? account.name.trim()
          : 'The saved account has no name.';
    } catch {
      text = 'Could not retrieve the saved account name. Try again.';
    }
  }

  await Xrm.Navigation.openAlertDialog({ title: 'Saved account name', text });
}
