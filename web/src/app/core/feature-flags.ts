import { InMemoryProvider, OpenFeature } from '@openfeature/web-sdk';
import { createOpenFeatureHook } from '@testchimp/flags/web';

/**
 * Checkout feature flags, read through OpenFeature.
 *
 * This starter app has no flag service, so the flags live here with their default arm. A browser can pick other arms
 * with window.__MILLIWAYS_FLAGS (for example { "teleport-delivery": "false" }), which is how the tests switch them.
 */
export type TipPreset = 'standard' | 'simplified' | 'minimal';

export const TIP_PRESETS: Record<TipPreset, number[]> = {
  standard: [0, 10, 15, 20],
  simplified: [0, 15, 20],
  minimal: [0, 20],
};

const ON_OFF = { true: true, false: false };

const FLAGS = {
  /** Kill switch for the Teleport delivery option. */
  'teleport-delivery': { variants: ON_OFF, defaultVariant: 'true', disabled: false },
  /** Staged rollout of the coupon field. */
  'checkout-coupon-field': { variants: ON_OFF, defaultVariant: 'true', disabled: false },
  /** Which tip percentages the order page offers. */
  'checkout-tip-presets': {
    variants: { standard: 'standard', simplified: 'simplified', minimal: 'minimal' },
    defaultVariant: 'standard',
    disabled: false,
  },
};

export async function initFeatureFlags(overrides: Record<string, string> = browserOverrides()): Promise<void> {
  const flags = Object.fromEntries(
    Object.entries(FLAGS).map(([key, flag]) => {
      const arm = overrides[key];
      return [key, arm !== undefined && arm in flag.variants ? { ...flag, defaultVariant: arm } : flag];
    }),
  );
  OpenFeature.clearHooks();
  // Tells TestChimp which arm a test ran. Does nothing outside a test.
  OpenFeature.addHooks(createOpenFeatureHook());
  await OpenFeature.setProviderAndWait(new InMemoryProvider(flags));
}

export function isTeleportEnabled(): boolean {
  return OpenFeature.getClient().getBooleanValue('teleport-delivery', true);
}

export function isCouponFieldEnabled(): boolean {
  return OpenFeature.getClient().getBooleanValue('checkout-coupon-field', true);
}

export function tipPercents(): number[] {
  const preset = OpenFeature.getClient().getStringValue('checkout-tip-presets', 'standard');
  return TIP_PRESETS[preset as TipPreset] ?? TIP_PRESETS.standard;
}

function browserOverrides(): Record<string, string> {
  return (globalThis as { __MILLIWAYS_FLAGS?: Record<string, string> }).__MILLIWAYS_FLAGS ?? {};
}
