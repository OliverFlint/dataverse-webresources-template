import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { XrmMockGenerator } from 'xrm-mock';
import { showAccountName } from '../src/commands/account';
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
