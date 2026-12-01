const registeredResource = Symbol.for('dataverse-webresources-template.resource');

export function exposeHandlers(path, name, handlers) {
  const segments = path.split('.');
  const leaf = segments.pop();
  let scope = globalThis;

  for (const segment of segments) {
    const descriptor = Object.getOwnPropertyDescriptor(scope, segment);
    if (!descriptor && !(segment in scope)) {
      Object.defineProperty(scope, segment, {
        value: Object.create(null),
        enumerable: true,
      });
    } else if (!descriptor?.value || typeof descriptor.value !== 'object') {
      throw new Error(
        `Cannot create web resource namespace ${path}: ${segment} is already in use.`,
      );
    }
    scope = Object.getOwnPropertyDescriptor(scope, segment).value;
  }

  const existing = Object.getOwnPropertyDescriptor(scope, leaf);
  if (
    existing?.value &&
    Object.getOwnPropertyDescriptor(existing.value, registeredResource)?.value === name
  ) {
    return;
  }
  if (leaf in scope) {
    throw new Error(`Cannot register ${name}: namespace ${path} is already in use.`);
  }

  const exports = Object.assign(Object.create(null), handlers);
  Object.defineProperty(exports, registeredResource, { value: name });
  Object.defineProperty(scope, leaf, { value: Object.freeze(exports), enumerable: true });
}
