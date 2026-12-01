type AccountQuickCreateForm = Xrm.Ext.Forms.account.quickcreate.AccountQuickCreate.Form;

export function onLoad(context: Xrm.Events.EventContext): void {
  const form = context.getFormContext() as AccountQuickCreateForm;
  form.getAttribute('name')?.setRequiredLevel('required');
}
