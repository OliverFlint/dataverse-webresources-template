import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { XrmMockGenerator } from 'xrm-mock';
import { showAccountName, showSavedAccountName } from '../src/commands/account';
import { onLoad, onNameChange } from '../src/forms/account/main';
import { onLoad as onQuickCreateLoad } from '../src/forms/account/quick-create';

beforeEach(() => {
  XrmMockGenerator.initialise();
});

afterEach(() => {
  vi.unstubAllGlobals();
  Reflect.deleteProperty(globalThis, 'Xrm');
});

describe('Account form events', () => {
  it('sets and clears the phone requirement on load and name changes', () => {
    const name = XrmMockGenerator.Attribute.createString('name', 'Tailspin Toys');
    const phone = XrmMockGenerator.Attribute.createString('telephone1', '');
    const context = XrmMockGenerator.getEventContext();

    onLoad(context);
    expect(phone.getRequiredLevel()).toBe('required');
    name.setValue('   ');
    onNameChange(context);
    expect(phone.getRequiredLevel()).toBe('none');
  });

  it('tolerates forms that omit the configured fields', () => {
    expect(() => onLoad(XrmMockGenerator.getEventContext())).not.toThrow();
    expect(() => onQuickCreateLoad(XrmMockGenerator.getEventContext())).not.toThrow();
  });

  it('requires the name on the Quick Create form', () => {
    const name = XrmMockGenerator.Attribute.createString('name', '');
    onQuickCreateLoad(XrmMockGenerator.getEventContext());
    expect(name.getRequiredLevel()).toBe('required');
  });
});

describe('Account form command', () => {
  it.each([
    [' Tailspin Toys ', 'Tailspin Toys'],
    ['', 'Enter an account name first.'],
  ])('opens an alert for the current form name %j', async (value, text) => {
    XrmMockGenerator.Attribute.createString('name', value);
    const alert = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('Xrm', { Navigation: { openAlertDialog: alert } });

    await showAccountName(XrmMockGenerator.getFormContext());
    expect(alert).toHaveBeenCalledWith({ title: 'Account', text });
  });
});

describe('Saved Account name command', () => {
  const id = 'e3f108b9-567f-4115-b2ff-f7a864d06728';

  it.each([
    ['saved', '{' + id + '}', 'Saved Fabrikam'],
    ['unavailable', '{' + id + '}', 'Could not retrieve the saved account name. Try again.'],
    ['unsaved', '', 'Save the account before checking its saved name.'],
  ])('shows the %s account result', async (scenario, recordId, text) => {
    const form = XrmMockGenerator.getFormContext();
    vi.spyOn(form.data.entity, 'getId').mockReturnValue(recordId);
    const retrieveRecord = vi.fn().mockResolvedValue({ name: 'Saved Fabrikam' });
    if (scenario === 'unavailable') retrieveRecord.mockRejectedValue(new Error('Unavailable'));
    const openAlertDialog = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('Xrm', { WebApi: { retrieveRecord }, Navigation: { openAlertDialog } });

    await showSavedAccountName(form);

    if (recordId) {
      expect(retrieveRecord).toHaveBeenCalledExactlyOnceWith('account', id, '?$select=name');
    } else {
      expect(retrieveRecord).not.toHaveBeenCalled();
    }
    expect(openAlertDialog).toHaveBeenCalledExactlyOnceWith({ title: 'Saved account name', text });
  });
});
