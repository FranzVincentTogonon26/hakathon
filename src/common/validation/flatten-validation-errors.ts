import type { ValidationError } from '@nestjs/common';

export interface ValidationErrorDetail {
  property: string;
  message: string;
}

/**
 * Flattens class-validator errors into `{ property, message }` pairs.
 * Nested errors use a dotted property path, e.g. `address.street`.
 */
export function flattenValidationErrors(
  errors: readonly ValidationError[],
  parent = '',
): ValidationErrorDetail[] {
  return errors.flatMap((error) => {
    const property = parent ? `${parent}.${error.property}` : error.property;

    const own = error.constraints
      ? Object.values(error.constraints).map((message) => ({ property, message }))
      : [];

    const children = error.children?.length
      ? flattenValidationErrors(error.children, property)
      : [];

    return [...own, ...children];
  });
}