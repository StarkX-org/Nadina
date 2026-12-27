import Feather from '@expo/vector-icons/Feather';
import type { ComponentProps } from 'react';

export type IconName = ComponentProps<typeof Feather>['name'];

export type IconProps = {
  name: IconName;
  size?: number;
  color: string;
};

/**
 * Decorative Feather icon. Hidden from screen readers: the control around it
 * carries the accessible label.
 */
export function Icon({ name, size = 20, color }: IconProps) {
  return (
    <Feather
      name={name}
      size={size}
      color={color}
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    />
  );
}
