type AccountMainForm = Xrm.Ext.Forms.account.main.Account.Form;

function updatePhoneRequirement(context: Xrm.Events.EventContext): void {
  const form = context.getFormContext() as AccountMainForm;
  const hasName = Boolean(form.getAttribute('name')?.getValue()?.trim());
  form.getAttribute('telephone1')?.setRequiredLevel(hasName ? 'required' : 'none');
}

export function onLoad(context: Xrm.Events.EventContext): void {
  updatePhoneRequirement(context);
}

export function onNameChange(context: Xrm.Events.EventContext): void {
  updatePhoneRequirement(context);
}
