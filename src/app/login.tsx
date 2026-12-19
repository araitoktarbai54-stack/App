import { useState } from 'react'
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native'
import { Link, router } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { supabase } from '@/utils/supabase'

const colors = {
  background: '#F4F8FA',
  surface: '#FFFFFF',
  ink: '#18364A',
  secondary: '#6E8797',
  blue: '#6CAEC8',
  border: '#E6EEF1',
}

export default function LoginScreen() {
  const insets = useSafeAreaInsets()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)

  const signIn = async () => {
    setMessage('')
    if (!supabase) {
      setMessage('Подключение Supabase не настроено. Проверьте переменные окружения.')
      return
    }
    if (!email.trim() || !password) {
      setMessage('Введите почту и пароль.')
      return
    }

    setLoading(true)
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      })
      if (error) {
        setMessage(`Supabase: ${error.message}`)
        return
      }
      router.replace('/')
    } catch (error: unknown) {
      setMessage(
        error instanceof Error
          ? `Не удалось связаться с Supabase: ${error.message}`
          : 'Не удалось связаться с Supabase. Проверьте интернет и настройки проекта.',
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <KeyboardAvoidingView
      style={[styles.screen, { paddingTop: Math.max(insets.top, 16) + 10 }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        <Link href="/" style={styles.backLink}>‹  На главную</Link>
        <View style={styles.content}>
          <View style={styles.brandMark}><Text style={styles.brandMarkText}>♡</Text></View>
          <Text style={styles.eyebrow}>РАДЫ ВАС ВИДЕТЬ</Text>
          <Text style={styles.title}>Войти в аккаунт</Text>
          <Text style={styles.subtitle}>Ваши привычки и анкета будут привязаны к вашему аккаунту.</Text>

          <Text style={styles.label}>Электронная почта</Text>
          <TextInput
            value={email}
            onChangeText={setEmail}
            placeholder="name@example.com"
            placeholderTextColor="#9AAEB8"
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            textContentType="emailAddress"
            style={styles.input}
            accessibilityLabel="Электронная почта"
          />
          <Text style={styles.label}>Пароль</Text>
          <TextInput
            value={password}
            onChangeText={setPassword}
            placeholder="Введите пароль"
            placeholderTextColor="#9AAEB8"
            secureTextEntry
            autoComplete="password"
            textContentType="password"
            style={styles.input}
            accessibilityLabel="Пароль"
          />
          {message ? <Text style={styles.message}>{message}</Text> : null}
          <Pressable
            onPress={() => void signIn()}
            disabled={loading}
            style={[styles.button, loading && styles.buttonDisabled]}
            accessibilityRole="button"
          >
            <Text style={styles.buttonText}>{loading ? 'Входим…' : 'Войти'}</Text>
          </Pressable>
          <View style={styles.footer}>
            <Text style={styles.footerText}>Впервые здесь? </Text>
            <Link href="/registration" style={styles.footerLink}>Создать аккаунт</Link>
          </View>
        </View>
        <Text style={[styles.privacy, { paddingBottom: Math.max(insets.bottom, 14) }]}>
          Доступ к данным ограничен аккаунтом и правилами базы данных.
        </Text>
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background, paddingHorizontal: 23 },
  scrollContent: { flexGrow: 1, paddingBottom: 8 },
  backLink: { color: '#598FA5', fontSize: 13, fontWeight: '600' },
  content: { flexGrow: 1, justifyContent: 'center' },
  brandMark: { width: 52, height: 52, borderRadius: 18, backgroundColor: '#E5F3F8', alignItems: 'center', justifyContent: 'center', marginBottom: 24 },
  brandMarkText: { color: colors.blue, fontSize: 25 },
  eyebrow: { color: colors.blue, fontSize: 10, fontWeight: '800', letterSpacing: 1.4, marginBottom: 8 },
  title: { color: colors.ink, fontSize: 28, fontWeight: '700', letterSpacing: -0.5 },
  subtitle: { color: colors.secondary, fontSize: 13, lineHeight: 20, marginTop: 7, marginBottom: 27 },
  label: { color: colors.ink, fontSize: 12, fontWeight: '600', marginBottom: 8 },
  input: { height: 50, borderRadius: 14, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, paddingHorizontal: 14, color: colors.ink, fontSize: 14, marginBottom: 16 },
  message: { color: '#7A6470', fontSize: 12, lineHeight: 18, backgroundColor: '#F8ECEE', borderRadius: 12, padding: 11, marginBottom: 14 },
  button: { minHeight: 51, borderRadius: 16, backgroundColor: colors.blue, alignItems: 'center', justifyContent: 'center', marginTop: 3 },
  buttonDisabled: { opacity: 0.65 },
  buttonText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  footer: { flexDirection: 'row', justifyContent: 'center', marginTop: 20 },
  footerText: { color: colors.secondary, fontSize: 12 },
  footerLink: { color: '#4F8EA7', fontSize: 12, fontWeight: '700' },
  privacy: { color: '#91A5AE', fontSize: 10, lineHeight: 15, textAlign: 'center' },
})
