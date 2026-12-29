import { forwardRef, useMemo, useState, type ComponentRef } from "react";
import { Pressable, StyleSheet, TextInput, View, type TextInputProps } from "react-native";
import { AppIcon } from "@/components/vastra/AppIcon";
import { radius, type ThemeColors } from "@/constants/vastraTheme";
import { useTheme } from "@/context/ThemeContext";

export type TextInputRef = ComponentRef<typeof TextInput>;

interface PasswordInputProps extends Omit<TextInputProps, "secureTextEntry"> {
  editable?: boolean;
}

export const PasswordInput = forwardRef<TextInputRef, PasswordInputProps>(function PasswordInput(
  { style, editable = true, ...props },
  ref
) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [visible, setVisible] = useState(false);

  return (
    <View style={[styles.wrap, !editable && styles.wrapDisabled]}>
      <TextInput
        ref={ref}
        {...props}
        editable={editable}
        secureTextEntry={!visible}
        autoCapitalize="none"
        placeholderTextColor={colors.textMuted}
        style={[styles.input, style]}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={visible ? "Hide password" : "Show password"}
        hitSlop={8}
        disabled={!editable}
        onPress={() => setVisible((prev) => !prev)}
        style={({ pressed }) => [styles.toggle, pressed && styles.pressed]}
      >
        <AppIcon name={visible ? "eyeOff" : "eye"} size={20} color={colors.textMuted} />
      </Pressable>
    </View>
  );
});

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    wrap: {
      flexDirection: "row",
      alignItems: "center",
      borderWidth: 1,
      borderColor: colors.borderStrong,
      borderRadius: radius.md,
      backgroundColor: colors.background,
      marginBottom: 14,
      paddingRight: 10,
    },
    wrapDisabled: {
      opacity: 0.7,
    },
    input: {
      flex: 1,
      paddingHorizontal: 14,
      paddingVertical: 12,
      fontSize: 15,
      color: colors.text,
    },
    toggle: {
      padding: 6,
      alignItems: "center",
      justifyContent: "center",
    },
    pressed: {
      opacity: 0.7,
    },
  });
}
