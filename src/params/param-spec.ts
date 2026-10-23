// Pure module (no A-Frame): also imported by `vite.config.ts` to validate experiment files.

export type NumberParam = {
  kind: 'number';
  default: number;
  min: number;
  max: number;
  /** Step of the settings panels. */
  step: number;
  unit?: string;
};

export type BooleanParam = {
  kind: 'boolean';
  default: boolean;
};

export type EnumParam<T extends string = string> = {
  kind: 'enum';
  default: T;
  options: readonly T[];
};

export type ParamSpec = NumberParam | BooleanParam | EnumParam;

export type ParamValue = number | boolean | string;

export type ParamValues = Record<string, ParamValue>;

/** A spec for every key of `Data`, of the kind matching its type. */
export type ParamSpecs<Data> = {
  [K in keyof Data]: Data[K] extends number
    ? NumberParam
    : Data[K] extends boolean
      ? BooleanParam
      : Data[K] extends string
        ? EnumParam<Data[K]>
        : never;
};

type SchemaProperty = { type: 'number' | 'boolean' | 'string'; default: ParamValue; oneOf?: readonly string[] };

/** The A-Frame schema properties of the specs. */
export function toSchema(specs: Record<string, ParamSpec>): Record<string, SchemaProperty> {
  return Object.fromEntries(Object.entries(specs).map(([key, spec]): [string, SchemaProperty] => {
    switch (spec.kind) {
      case 'number':
        return [key, { type: 'number', default: spec.default }];
      case 'boolean':
        return [key, { type: 'boolean', default: spec.default }];
      case 'enum':
        return [key, { type: 'string', default: spec.default, oneOf: spec.options }];
    }
  }));
}

export function defaultValues(specs: Record<string, ParamSpec>): ParamValues {
  return Object.fromEntries(Object.entries(specs).map(([key, spec]) => [key, spec.default]));
}

/** Why `value` is not valid for `spec`, or null if it is. */
export function paramError(spec: ParamSpec, value: unknown): string | null {
  switch (spec.kind) {
    case 'number':
      if (typeof value !== 'number' || !Number.isFinite(value)) {
        return `must be a number, got ${JSON.stringify(value)}`;
      }

      return value < spec.min || value > spec.max ? `${value} is outside ${spec.min}…${spec.max}` : null;
    case 'boolean':
      return typeof value === 'boolean' ? null : `must be true or false, got ${JSON.stringify(value)}`;
    case 'enum':
      return typeof value === 'string' && spec.options.includes(value)
        ? null
        : `must be one of ${spec.options.map((option) => `"${option}"`).join(', ')}, got ${JSON.stringify(value)}`;
  }
}
