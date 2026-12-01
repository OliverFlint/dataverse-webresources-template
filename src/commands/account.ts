type AccountMainForm = Xrm.Ext.Forms.account.main.Account.Form;

export async function showAccountName(primaryControl: Xrm.FormContext): Promise<void> {
  const form = primaryControl as AccountMainForm;
  const name = form.getAttribute('name')?.getValue()?.trim();
  await Xrm.Navigation.openAlertDialog({
    title: 'Account',
    text: name || 'Enter an account name first.',
  });
}
