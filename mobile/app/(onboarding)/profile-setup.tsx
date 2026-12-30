import { useEffect, useState } from 'react';
import { Controller } from 'react-hook-form';
import { router } from 'expo-router';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { Button, ErrorState, LoadingState, Screen, useTheme } from '@/components/ui';
import { isApiError, isNetworkError } from '@/api/errors';
import { useZodForm } from '@/hooks/useZodForm';
import { applyServerFieldErrors } from '@/lib/forms';
import { useSaveStudentProfile } from '@/features/onboarding/queries';
import { studentProfileSchema, type StudentProfileFormValues } from '@/features/onboarding/schema';
import { useMe } from '@/features/profile/queries';

const fields = ['displayName', 'university'] as const;

export default function ProfileSetupScreen() {
  const theme = useTheme();
  const me = useMe();
  const saveProfile = useSaveStudentProfile();
  const [submitError, setSubmitError] = useState<string | null>(null);
  const form = useZodForm(studentProfileSchema, {
    defaultValues: { displayName: '', university: '' },
  });

  useEffect(() => {
    if (me.data?.studentProfile) {
      form.reset(me.data.studentProfile);
    }
  }, [form.reset, me.data?.studentProfile]);

  if (me.isPending) return <LoadingState message="Loading your profile…" />;
  if (me.isError) {
    return (
      <ErrorState
        title="Couldn't load your account"
        error={me.error}
        onRetry={() => me.refetch()}
        retrying={me.isRefetching}
      />
    );
  }

  const onSubmit = form.handleSubmit(async (values: StudentProfileFormValues) => {
    setSubmitError(null);
    try {
      await saveProfile.mutateAsync(values);
      router.replace('/feed');
    } catch (error) {
      if (!applyServerFieldErrors(error, form.setError, fields)) {
        if (isApiError(error) && error.status === 401) {
          setSubmitError('Your session has expired. Sign in again to continue.');
        } else if (isNetworkError(error)) {
          setSubmitError('Could not reach Nadina. Check your connection and try again.');
        } else {
          setSubmitError('We could not save your profile. Please try again.');
        }
      }
    }
  });

  const fieldStyle = [
    styles.input,
    {
      backgroundColor: theme.colors.surface,
      borderColor: theme.colors.border,
      color: theme.colors.text,
      borderRadius: theme.radius.md,
    },
  ];

  return (
    <Screen title="Set up your profile">
      <Text style={{ color: theme.colors.textMuted, fontSize: theme.fontSize.md }}>
        Add your name and university to personalize your Nadina experience.
      </Text>

      <View style={styles.field}>
        <Text style={[styles.label, { color: theme.colors.text }]}>Full name</Text>
        <Controller
          control={form.control}
          name="displayName"
          render={({ field, fieldState }) => (
            <>
              <TextInput
                accessibilityLabel="Full name"
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                placeholder="Enter your full name"
                placeholderTextColor={theme.colors.textMuted}
                autoCapitalize="words"
                autoCorrect={false}
                editable={!saveProfile.isPending}
                maxLength={100}
                returnKeyType="next"
                style={[fieldStyle, fieldState.error && { borderColor: theme.colors.danger }]}
              />
              {fieldState.error ? (
                <Text accessibilityRole="alert" style={[styles.error, { color: theme.colors.danger }]}>
                  {fieldState.error.message}
                </Text>
              ) : null}
            </>
          )}
        />
      </View>

      <View style={styles.field}>
        <Text style={[styles.label, { color: theme.colors.text }]}>University</Text>
        <Controller
          control={form.control}
          name="university"
          render={({ field, fieldState }) => (
            <>
              <TextInput
                accessibilityLabel="University"
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                placeholder="Enter your university"
                placeholderTextColor={theme.colors.textMuted}
                autoCapitalize="words"
                autoCorrect={false}
                editable={!saveProfile.isPending}
                maxLength={150}
                returnKeyType="done"
                style={[fieldStyle, fieldState.error && { borderColor: theme.colors.danger }]}
              />
              {fieldState.error ? (
                <Text accessibilityRole="alert" style={[styles.error, { color: theme.colors.danger }]}>
                  {fieldState.error.message}
                </Text>
              ) : null}
            </>
          )}
        />
      </View>

      {submitError ? (
        <Text accessibilityRole="alert" style={{ color: theme.colors.danger }}>
          {submitError}
        </Text>
      ) : null}

      <Button
        label={saveProfile.isPending ? 'Saving…' : 'Save and continue'}
        onPress={onSubmit}
        disabled={saveProfile.isPending}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  field: { gap: 8 },
  label: { fontSize: 15, fontWeight: '600' },
  input: {
    minHeight: 50,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
  },
  error: { fontSize: 13 },
});
