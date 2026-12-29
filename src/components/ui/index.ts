// HobbyCircle Design System — Shared UI Primitives Export

// Foundation Primitives
export { Button, type ButtonProps, type ButtonVariant, type ButtonSize } from './Button';
export { Card, type CardProps, type CardPadding } from './Card';
export { SectionHeader, type SectionHeaderProps } from './SectionHeader';
export { Chip, type ChipProps, type ChipVariant, type ChipSize } from './Chip';
export { Badge, type BadgeProps, type BadgeVariant } from './Badge';
export { Avatar, type AvatarProps, type AvatarSize } from './Avatar';
export { ListRow, type ListRowProps } from './ListRow';
export { Divider, type DividerProps } from './Divider';

// Specialized / Existing Inputs
export { PrimaryButton } from './PrimaryButton';
export { FormTextInput } from './FormTextInput';
export { PasswordInput } from './PasswordInput';
export { OtpInput } from './OtpInput';
export { ErrorMessage } from './ErrorMessage';
export { SocialAuthButton } from './SocialAuthButton';
export { OnboardingProgressBar } from './OnboardingProgressBar';

// Custom Dialog & Notification System
export {
  AppDialog,
  AppAlert,
  AppDialogProvider,
  useAppDialog,
  type AppDialogConfig,
  type AppDialogType,
  type AppConfirmOptions,
  type AppDialogButton,
} from './AppDialog';

export { ForayBackground } from './ForayBackground';
export { ImageFirstContentCard, type ImageFirstContentCardProps } from './ImageFirstContentCard';
export { OnboardingHeader } from './OnboardingHeader';
export { OnboardingBottomAction } from './OnboardingBottomAction';
export { KeyboardAwareContainer, useKeyboardAware } from './KeyboardAwareContainer';
export { InlineErrorState } from './InlineErrorState';
export {
  GlassSurface,
  getGlassTokens,
  useGlassTokens,
  type GlassLevel,
  type GlassPaletteTokens,
  type GlassSurfaceProps,
} from './GlassSurface';

