import { useEffect, useMemo, useState } from 'react'
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native'
import { Link } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import type { User } from '@supabase/supabase-js'
import { supabase } from '@/utils/supabase'

type Tab = 'Главная' | 'Анкета' | 'Справочник' | 'Профиль'
type Activity = 'Сидячий' | 'Умеренный' | 'Активный'
type StressLevel = 'Низкий' | 'Средний' | 'Высокий'
type NutritionStyle = 'Разнообразное' | 'Хочу улучшить'
type FamilyHistoryStatus = 'conditions' | 'none' | 'unknown'

type HealthProfile = {
  age: string
  height: string
  weight: string
  sleepHours: number | null
  activity: Activity | null
  smokes: boolean | null
  stressLevel: StressLevel | null
  nutritionStyle: NutritionStyle | null
  familyHistory: string[]
  familyHistoryStatus: FamilyHistoryStatus | null
  symptoms: string
  labNotes: string
}

const initialProfile: HealthProfile = {
  age: '',
  height: '',
  weight: '',
  sleepHours: null,
  activity: null,
  smokes: null,
  stressLevel: null,
  nutritionStyle: null,
  familyHistory: [],
  familyHistoryStatus: null,
  symptoms: '',
  labNotes: '',
}

const familyConditions = [
  'Сердечно-сосудистые заболевания',
  'Диабет 2 типа',
  'Повышенное давление',
  'Онкологические заболевания',
]

const articles = [
  {
    icon: '♡',
    category: 'СЕРДЦЕ И СОСУДЫ',
    title: 'Как добавить больше движения в день',
    description: 'Небольшие привычки, которые помогают чаще двигаться.',
    color: '#E8F4F4',
  },
  {
    icon: '◌',
    category: 'СОН И ВОССТАНОВЛЕНИЕ',
    title: 'Ритуал спокойного вечера',
    description: 'Простые способы подготовиться ко сну.',
    color: '#EEF0FA',
  },
  {
    icon: '⌁',
    category: 'ПИТАНИЕ',
    title: 'Сбалансированная тарелка',
    description: 'Как разнообразить рацион без строгих диет.',
    color: '#EFF5E9',
  },
]

const palette = {
  background: '#F4F8FA',
  surface: '#FFFFFF',
  ink: '#18364A',
  secondary: '#6E8797',
  muted: '#9AAEB8',
  blue: '#74B7D0',
  paleBlue: '#E5F3F8',
  green: '#8DBDA7',
  paleGreen: '#EAF4EF',
  border: '#E6EEF1',
  lavender: '#F0F0FA',
}

export default function IndexScreen() {
  const insets = useSafeAreaInsets()
  const [tab, setTab] = useState<Tab>('Главная')
  const [profile, setProfile] = useState<HealthProfile>(initialProfile)
  const [user, setUser] = useState<User | null>(null)
  const [notice, setNotice] = useState('')
  const [search, setSearch] = useState('')
  const [showDailyTip, setShowDailyTip] = useState(true)
  const [healthDataConsent, setHealthDataConsent] = useState(false)
  const [confirmProfileDeletion, setConfirmProfileDeletion] = useState(false)
  const completedSections = [
    Boolean(profile.age.trim() && profile.height.trim() && profile.weight.trim()),
    profile.familyHistoryStatus !== null,
    Boolean(profile.activity && profile.sleepHours !== null),
    profile.smokes !== null,
    Boolean(profile.stressLevel && profile.nutritionStyle),
  ].filter(Boolean).length
  const completionPercent = Math.round((completedSections / 5) * 100)

  useEffect(() => {
    const client = supabase
    if (!client) return

    let active = true
    let activeUserId: string | null = null
    let authEventReceived = false
    const loadProfile = async (userId: string) => {
      const { data, error } = await client
        .from('health_profiles')
        .select('data, health_data_consent_at')
        .eq('user_id', userId)
        .maybeSingle()

      if (!active || activeUserId !== userId) return
      if (error) {
        setNotice('Не удалось загрузить сохранённую анкету. Попробуйте позже.')
        return
      }
      if (data?.data) {
        const savedProfile: Partial<HealthProfile> = data.data
        setProfile({
          ...initialProfile,
          ...savedProfile,
          familyHistoryStatus: savedProfile.familyHistoryStatus
            ?? (savedProfile.familyHistory?.length
              ? 'conditions'
              : null),
        })
        setHealthDataConsent(Boolean(data.health_data_consent_at))
      }
    }

    const acceptSession = (currentUser: User | null) => {
      activeUserId = currentUser?.id ?? null
      setUser(currentUser)
      setProfile(initialProfile)
      setHealthDataConsent(false)
      setConfirmProfileDeletion(false)
      setNotice('')
      if (currentUser) void loadProfile(currentUser.id)
    }

    const { data: authListener } = client.auth.onAuthStateChange((_event, session) => {
      authEventReceived = true
      acceptSession(session?.user ?? null)
    })

    client.auth.getSession().then(({ data, error }) => {
      if (!active || authEventReceived) return
      if (error) {
        setNotice('Не удалось проверить вход в аккаунт.')
        return
      }
      acceptSession(data.session?.user ?? null)
    })

    return () => {
      active = false
      authListener.subscription.unsubscribe()
    }
  }, [])

  const filteredArticles = useMemo(
    () =>
      articles.filter((article) =>
        `${article.category} ${article.title} ${article.description}`
          .toLowerCase()
          .includes(search.trim().toLowerCase()),
      ),
    [search],
  )

  const toggleCondition = (condition: string) => {
    setProfile((current) => {
      const familyHistory = current.familyHistory.includes(condition)
        ? current.familyHistory.filter((item) => item !== condition)
        : [...current.familyHistory, condition]
      return {
        ...current,
        familyHistory,
        familyHistoryStatus: familyHistory.length > 0 ? 'conditions' : 'none',
      }
    })
  }

  const saveProfile = async () => {
    setNotice('')
    if (!supabase) {
      setNotice('Supabase не настроен. Анкета сохранена только до закрытия приложения.')
      return
    }
    if (!user) {
      setNotice('Анкета доступна в этой сессии. Войдите в аккаунт, чтобы сохранить её в Supabase.')
      return
    }
    if (!healthDataConsent) {
      setNotice('Чтобы сохранить медицинскую анкету в аккаунте, отметьте согласие ниже.')
      return
    }

    const { error } = await supabase.from('health_profiles').upsert(
      {
        user_id: user.id,
        data: profile,
        health_data_consent_at: new Date().toISOString(),
        consent_version: 'v1',
      },
      { onConflict: 'user_id' },
    )
    if (error) {
      setNotice('Не получилось сохранить анкету. Проверьте подключение и настройки базы.')
      return
    }
    setNotice('Анкета сохранена в вашем аккаунте.')
  }

  const deleteHealthProfile = async () => {
    if (!supabase || !user) {
      setNotice('Войдите в аккаунт, чтобы удалить сохранённую анкету.')
      return
    }

    const { error } = await supabase
      .from('health_profiles')
      .delete()
      .eq('user_id', user.id)

    if (error) {
      setNotice('Не удалось удалить анкету. Попробуйте позже.')
      return
    }

    setProfile(initialProfile)
    setHealthDataConsent(false)
    setConfirmProfileDeletion(false)
    setNotice('Сохранённая анкета удалена.')
  }

  const renderDashboard = () => (
    <>
      <View style={styles.greetingRow}>
        <View>
          <Text style={styles.eyebrow}>ВАШ ПРОСТРАНСТВО ЗДОРОВЬЯ</Text>
          <Text style={styles.pageTitle}>Доброе утро</Text>
          <Text style={styles.subtitle}>Маленькие шаги — большая забота о себе.</Text>
        </View>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>♡</Text>
        </View>
      </View>

      <View style={styles.scoreCard}>
        <View style={styles.scoreTop}>
          <View style={styles.scoreIcon}>
            <Text style={styles.scoreIconText}>✦</Text>
          </View>
          <View style={styles.scoreCopy}>
            <Text style={styles.cardEyebrow}>ВАШ ПРОГРЕСС</Text>
            <Text style={styles.scoreTitle}>Заполненность анкеты</Text>
          </View>
          <Text style={styles.scoreNumber}>{completionPercent}<Text style={styles.scoreOutOf}>%</Text></Text>
        </View>
        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: `${completionPercent}%` }]} />
        </View>
        <Text style={styles.scoreFootnote}>
          {completedSections === 4
            ? 'Анкета заполнена. Это не медицинская оценка.'
            : 'Заполните анкету, чтобы сохранить свой профиль привычек.'}
        </Text>
      </View>

      <View style={styles.sectionHeading}>
        <Text style={styles.sectionTitle}>Ваши привычки</Text>
        <Pressable onPress={() => setTab('Анкета')} accessibilityRole="button">
          <Text style={styles.linkText}>Обновить</Text>
        </Pressable>
      </View>
      <View style={styles.habitsGrid}>
        <HabitCard icon="◷" title="Сон" value={profile.sleepHours === null ? '—' : `${profile.sleepHours} ч`} note="за ночь" tint={palette.lavender} />
        <HabitCard
          icon="↗"
          title="Движение"
          value={profile.activity ?? 'Не указано'}
          note="ваш уровень"
          tint={palette.paleGreen}
        />
      </View>

      <View style={styles.sectionHeading}>
        <Text style={styles.sectionTitle}>Мягкие подсказки</Text>
        <Text style={styles.sectionCount}>НА СЕГОДНЯ</Text>
      </View>
      {showDailyTip && (
        <View style={styles.tipCard}>
          <View style={styles.tipIcon}><Text style={styles.tipIconText}>☼</Text></View>
          <View style={styles.tipCopy}>
            <Text style={styles.tipTitle}>
              {profile.activity === 'Сидячий' ? 'Начните с короткой прогулки' : 'Прогуляйтесь в комфортном темпе'}
            </Text>
            <Text style={styles.tipBody}>
              {profile.familyHistory.includes('Диабет 2 типа') && profile.activity === 'Сидячий'
                ? 'Семейную историю диабета и привычки можно обсудить с врачом. Начните с посильного движения — это общий совет, не лечение.'
                : 'Добавьте немного движения в день, если вам это комфортно. Регулярность важнее интенсивности.'}
            </Text>
          </View>
        </View>
      )}
      {profile.familyHistory.length > 0 && (
        <View style={styles.infoCard}>
          <Text style={styles.infoTitle}>Семейная история учтена</Text>
          <Text style={styles.infoText}>
            Это повод обсудить профилактические обследования с врачом, а не диагноз.
          </Text>
        </View>
      )}
      <View style={styles.disclaimer}>
        <Text style={styles.disclaimerIcon}>ⓘ</Text>
        <Text style={styles.disclaimerText}>
          Советы носят информационный характер и не заменяют консультацию врача.
        </Text>
      </View>
    </>
  )

  const renderQuestionnaire = () => (
    <>
      <Text style={styles.eyebrow}>ВАШ ПРОФИЛЬ</Text>
      <Text style={styles.pageTitle}>Анкета здоровья</Text>
      <Text style={styles.subtitle}>Заполните только то, чем готовы поделиться.</Text>

      <View style={styles.formCard}>
        <Text style={styles.formSectionTitle}>Немного о вас</Text>
        <Text style={styles.fieldLabel}>Возраст</Text>
        <TextInput
          value={profile.age}
          onChangeText={(age) => setProfile((current) => ({ ...current, age }))}
          keyboardType="number-pad"
          placeholder="Например, 32"
          placeholderTextColor={palette.muted}
          style={styles.input}
          accessibilityLabel="Возраст"
        />
        <View style={styles.inputRow}>
          <View style={styles.inputColumn}>
            <Text style={styles.fieldLabel}>Рост, см</Text>
            <TextInput
              value={profile.height}
              onChangeText={(height) => setProfile((current) => ({ ...current, height }))}
              keyboardType="number-pad"
              placeholder="170"
              placeholderTextColor={palette.muted}
              style={styles.input}
              accessibilityLabel="Рост в сантиметрах"
            />
          </View>
          <View style={styles.inputColumn}>
            <Text style={styles.fieldLabel}>Вес, кг</Text>
            <TextInput
              value={profile.weight}
              onChangeText={(weight) => setProfile((current) => ({ ...current, weight }))}
              keyboardType="decimal-pad"
              placeholder="65"
              placeholderTextColor={palette.muted}
              style={styles.input}
              accessibilityLabel="Вес в килограммах"
            />
          </View>
        </View>
      </View>

      <View style={styles.formCard}>
        <Text style={styles.formSectionTitle}>Семейная история</Text>
        <Text style={styles.helperText}>Отметьте, если такое заболевание встречалось у близких.</Text>
        {familyConditions.map((condition) => {
          const selected = profile.familyHistory.includes(condition)
          return (
            <Pressable
              key={condition}
              onPress={() => toggleCondition(condition)}
              style={styles.checkRow}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: selected }}
            >
              <View style={[styles.checkbox, selected && styles.checkboxSelected]}>
                {selected && <Text style={styles.checkmark}>✓</Text>}
              </View>
              <Text style={styles.checkLabel}>{condition}</Text>
            </Pressable>
          )
        })}
        <View style={styles.historyAnswers}>
          <Pressable
            onPress={() => setProfile((current) => ({
              ...current,
              familyHistory: [],
              familyHistoryStatus: 'none',
            }))}
            style={[
              styles.historyAnswer,
              profile.familyHistoryStatus === 'none' && styles.historyAnswerSelected,
            ]}
            accessibilityRole="radio"
            accessibilityState={{ selected: profile.familyHistoryStatus === 'none' }}
          >
            <Text style={styles.historyAnswerText}>Ни одного из перечисленных</Text>
          </Pressable>
          <Pressable
            onPress={() => setProfile((current) => ({
              ...current,
              familyHistory: [],
              familyHistoryStatus: 'unknown',
            }))}
            style={[
              styles.historyAnswer,
              profile.familyHistoryStatus === 'unknown' && styles.historyAnswerSelected,
            ]}
            accessibilityRole="radio"
            accessibilityState={{ selected: profile.familyHistoryStatus === 'unknown' }}
          >
            <Text style={styles.historyAnswerText}>Не знаю / предпочитаю не указывать</Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.formCard}>
        <Text style={styles.formSectionTitle}>Образ жизни</Text>
        <Text style={styles.fieldLabel}>Физическая активность</Text>
        <View style={styles.choiceRow}>
          {(['Сидячий', 'Умеренный', 'Активный'] as Activity[]).map((activity) => (
            <ChoiceChip
              key={activity}
              label={activity}
              selected={profile.activity === activity}
              onPress={() => setProfile((current) => ({ ...current, activity }))}
            />
          ))}
        </View>
        <View style={styles.sleepRow}>
          <View>
            <Text style={styles.fieldLabel}>Сон</Text>
            <Text style={styles.helperText}>Сколько часов обычно спите?</Text>
          </View>
          <View style={styles.stepper}>
            <Pressable
              onPress={() => setProfile((current) => ({
                ...current,
                sleepHours: current.sleepHours === null ? 7 : Math.max(1, current.sleepHours - 1),
              }))}
              style={styles.stepButton}
              accessibilityLabel="Уменьшить продолжительность сна"
            ><Text style={styles.stepText}>−</Text></Pressable>
            <Text style={styles.sleepValue}>{profile.sleepHours ?? '—'}</Text>
            <Pressable
              onPress={() => setProfile((current) => ({
                ...current,
                sleepHours: current.sleepHours === null ? 7 : Math.min(12, current.sleepHours + 1),
              }))}
              style={styles.stepButton}
              accessibilityLabel="Увеличить продолжительность сна"
            ><Text style={styles.stepText}>+</Text></Pressable>
          </View>
        </View>
        <Pressable
          onPress={() => setProfile((current) => ({ ...current, smokes: current.smokes !== true }))}
          style={styles.toggleRow}
          accessibilityRole="switch"
          accessibilityState={{ checked: profile.smokes === true }}
        >
          <View>
            <Text style={styles.checkLabel}>Курение</Text>
            <Text style={styles.helperText}>
              {profile.smokes === null ? 'Можно пропустить этот вопрос' : profile.smokes ? 'Отмечено: курю' : 'Отмечено: не курю'}
            </Text>
          </View>
          <View style={[styles.toggle, profile.smokes === true && styles.toggleOn]}>
            <View style={[styles.toggleKnob, profile.smokes === true && styles.toggleKnobOn]} />
          </View>
        </Pressable>
        <Text style={[styles.fieldLabel, styles.spacedField]}>Уровень стресса</Text>
        <View style={styles.choiceRow}>
          {(['Низкий', 'Средний', 'Высокий'] as StressLevel[]).map((stressLevel) => (
            <ChoiceChip
              key={stressLevel}
              label={stressLevel}
              selected={profile.stressLevel === stressLevel}
              onPress={() => setProfile((current) => ({ ...current, stressLevel }))}
            />
          ))}
        </View>
        <Text style={styles.fieldLabel}>Питание</Text>
        <View style={styles.choiceRow}>
          {(['Разнообразное', 'Хочу улучшить'] as NutritionStyle[]).map((nutritionStyle) => (
            <ChoiceChip
              key={nutritionStyle}
              label={nutritionStyle}
              selected={profile.nutritionStyle === nutritionStyle}
              onPress={() => setProfile((current) => ({ ...current, nutritionStyle }))}
            />
          ))}
        </View>
      </View>

      <View style={styles.formCard}>
        <Text style={styles.formSectionTitle}>Дополнительно — по желанию</Text>
        <Text style={styles.fieldLabel}>Хронические симптомы</Text>
        <TextInput
          value={profile.symptoms}
          onChangeText={(symptoms) => setProfile((current) => ({ ...current, symptoms }))}
          placeholder="Можно пропустить"
          placeholderTextColor={palette.muted}
          style={[styles.input, styles.multilineInput]}
          multiline
          accessibilityLabel="Хронические симптомы, необязательное поле"
        />
        <Text style={styles.fieldLabel}>Результаты анализов</Text>
        <TextInput
          value={profile.labNotes}
          onChangeText={(labNotes) => setProfile((current) => ({ ...current, labNotes }))}
          placeholder="Только если хотите указать"
          placeholderTextColor={palette.muted}
          style={[styles.input, styles.multilineInput]}
          multiline
          accessibilityLabel="Результаты анализов, необязательное поле"
        />
      </View>
      {user && (
        <Pressable
          onPress={() => setHealthDataConsent((consented) => !consented)}
          style={styles.consentRow}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: healthDataConsent }}
        >
          <View style={[styles.checkbox, healthDataConsent && styles.checkboxSelected]}>
            {healthDataConsent && <Text style={styles.checkmark}>✓</Text>}
          </View>
          <Text style={styles.consentText}>
            Согласен(на) сохранить ответы анкеты в своём аккаунте Supabase.
          </Text>
        </Pressable>
      )}
      <Pressable onPress={() => void saveProfile()} style={styles.primaryButton} accessibilityRole="button">
        <Text style={styles.primaryButtonText}>Сохранить анкету</Text>
      </Pressable>
      {notice ? <Text style={styles.notice}>{notice}</Text> : null}
      <Text style={styles.smallPrint}>
        Информация о здоровье относится к чувствительным данным. Делитесь только необходимым.
      </Text>
    </>
  )

  const renderLibrary = () => (
    <>
      <Text style={styles.eyebrow}>ЗНАНИЯ ДЛЯ ЗДОРОВЫХ ПРИВЫЧЕК</Text>
      <Text style={styles.pageTitle}>Справочник</Text>
      <Text style={styles.subtitle}>Коротко и понятно о повседневной профилактике.</Text>
      <TextInput
        value={search}
        onChangeText={setSearch}
        placeholder="Найти тему"
        placeholderTextColor={palette.muted}
        style={styles.searchInput}
        accessibilityLabel="Поиск по справочнику"
      />
      {filteredArticles.map((article) => (
        <View key={article.title} style={styles.articleCard}>
          <View style={[styles.articleIcon, { backgroundColor: article.color }]}>
            <Text style={styles.articleIconText}>{article.icon}</Text>
          </View>
          <Text style={styles.articleCategory}>{article.category}</Text>
          <Text style={styles.articleTitle}>{article.title}</Text>
          <Text style={styles.articleDescription}>{article.description}</Text>
          <Text style={styles.articleNote}>Материал для общего ознакомления · 3 мин</Text>
        </View>
      ))}
      {filteredArticles.length === 0 && <Text style={styles.emptySearch}>По этой теме пока нет материалов.</Text>}
      <View style={styles.disclaimer}>
        <Text style={styles.disclaimerIcon}>ⓘ</Text>
        <Text style={styles.disclaimerText}>
          Материалы не заменяют рекомендации врача. При вопросах о здоровье обратитесь к специалисту.
        </Text>
      </View>
    </>
  )

  const renderProfile = () => (
    <>
      <Text style={styles.eyebrow}>ВАШЕ ПРОСТРАНСТВО</Text>
      <Text style={styles.pageTitle}>Профиль</Text>
      <Text style={styles.subtitle}>Настройте приложение под себя.</Text>

      <View style={styles.profileCard}>
        <View style={styles.profileAvatar}><Text style={styles.profileAvatarText}>♡</Text></View>
        <View style={styles.profileCopy}>
          <Text style={styles.profileName}>{user?.email ?? 'Гость'}</Text>
          <Text style={styles.profileHint}>
            {user ? 'Аккаунт Supabase' : 'Войдите, чтобы синхронизировать анкету'}
          </Text>
        </View>
      </View>

      {!user && (
        <View style={styles.accountActions}>
          <Link href="/login" asChild>
            <Pressable style={styles.primaryButton}><Text style={styles.primaryButtonText}>Войти в аккаунт</Text></Pressable>
          </Link>
          <Link href="/registration" asChild>
            <Pressable style={styles.secondaryButton}><Text style={styles.secondaryButtonText}>Создать аккаунт</Text></Pressable>
          </Link>
          {!supabase && <Text style={styles.notice}>Добавьте ключи Supabase в .env.local, чтобы включить аккаунты.</Text>}
        </View>
      )}

      <View style={styles.settingsCard}>
        <Text style={styles.formSectionTitle}>Настройки</Text>
        <Pressable
          onPress={() => setShowDailyTip((enabled) => !enabled)}
          style={styles.settingRow}
          accessibilityRole="switch"
          accessibilityState={{ checked: showDailyTip }}
        >
          <View>
            <Text style={styles.checkLabel}>Подсказка на главной</Text>
            <Text style={styles.helperText}>Показывать карточку совета</Text>
          </View>
          <View style={[styles.toggle, showDailyTip && styles.toggleOn]}>
            <View style={[styles.toggleKnob, showDailyTip && styles.toggleKnobOn]} />
          </View>
        </Pressable>
        {user && (
          <>
            <Pressable
              onPress={() => setConfirmProfileDeletion((confirming) => !confirming)}
              style={styles.logoutButton}
            >
              <Text style={styles.logoutText}>
                {confirmProfileDeletion ? 'Отменить удаление анкеты' : 'Удалить сохранённую анкету'}
              </Text>
            </Pressable>
            {confirmProfileDeletion && (
              <View style={styles.deleteConfirmation}>
                <Text style={styles.infoText}>Удалить ответы анкеты из Supabase? Это действие нельзя отменить.</Text>
                <Pressable onPress={() => void deleteHealthProfile()} style={styles.deleteButton}>
                  <Text style={styles.deleteButtonText}>Да, удалить анкету</Text>
                </Pressable>
              </View>
            )}
            <Pressable
              onPress={async () => {
                if (!supabase) return
                const { error } = await supabase.auth.signOut()
                setNotice(error ? 'Не удалось выйти из аккаунта.' : 'Вы вышли из аккаунта.')
                if (error) setUser(user)
              }}
              style={styles.logoutButton}
            >
              <Text style={styles.logoutText}>Выйти из аккаунта</Text>
            </Pressable>
          </>
        )}
      </View>
      <View style={styles.infoCard}>
        <Text style={styles.infoTitle}>Как хранятся данные</Text>
        <Text style={styles.infoText}>
          Анкета отправляется только после входа и вашего согласия. Доступ к строке профиля ограничен политиками базы данных.
        </Text>
      </View>
      {notice ? <Text style={styles.notice}>{notice}</Text> : null}
      <Text style={styles.smallPrint}>Версия 1.0 · Информация не является медицинским заключением.</Text>
    </>
  )

  return (
    <View style={styles.screen}>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingTop: Math.max(insets.top, 16) + 10 }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {tab === 'Главная' && renderDashboard()}
        {tab === 'Анкета' && renderQuestionnaire()}
        {tab === 'Справочник' && renderLibrary()}
        {tab === 'Профиль' && renderProfile()}
      </ScrollView>
      <View style={[styles.tabBar, { paddingBottom: Math.max(insets.bottom, 10) }]}>
        {([
          ['Главная', '⌂'],
          ['Анкета', '▤'],
          ['Справочник', '◉'],
          ['Профиль', '♡'],
        ] as [Tab, string][]).map(([label, icon]) => (
          <Pressable
            key={label}
            style={styles.tabButton}
            onPress={() => {
              setTab(label)
              setNotice('')
            }}
            accessibilityRole="tab"
            accessibilityState={{ selected: tab === label }}
          >
            <Text style={[styles.tabIcon, tab === label && styles.tabIconActive]}>{icon}</Text>
            <Text style={[styles.tabLabel, tab === label && styles.tabLabelActive]}>{label}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  )
}

function HabitCard({
  icon,
  title,
  value,
  note,
  tint,
}: {
  icon: string
  title: string
  value: string
  note: string
  tint: string
}) {
  return (
    <View style={styles.habitCard}>
      <View style={[styles.habitIcon, { backgroundColor: tint }]}><Text style={styles.habitIconText}>{icon}</Text></View>
      <Text style={styles.habitTitle}>{title}</Text>
      <Text style={styles.habitValue}>{value}</Text>
      <Text style={styles.habitNote}>{note}</Text>
    </View>
  )
}

function ChoiceChip({
  label,
  selected,
  onPress,
}: {
  label: Activity | StressLevel | NutritionStyle
  selected: boolean
  onPress: () => void
}) {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.choiceChip, selected && styles.choiceChipSelected]}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
    >
      <Text style={[styles.choiceText, selected && styles.choiceTextSelected]}>{label}</Text>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: palette.background },
  content: { paddingHorizontal: 22, paddingBottom: 26 },
  greetingRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 22 },
  eyebrow: { color: palette.blue, fontSize: 10, fontWeight: '800', letterSpacing: 1.3, marginBottom: 8 },
  pageTitle: { color: palette.ink, fontSize: 29, lineHeight: 36, fontWeight: '700', letterSpacing: -0.5 },
  subtitle: { color: palette.secondary, fontSize: 14, lineHeight: 21, marginTop: 6, marginBottom: 22 },
  avatar: { width: 48, height: 48, borderRadius: 18, backgroundColor: palette.paleBlue, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: palette.blue, fontSize: 23, fontWeight: '600' },
  scoreCard: { borderRadius: 24, padding: 20, backgroundColor: palette.surface, marginBottom: 25, borderWidth: 1, borderColor: palette.border },
  scoreTop: { flexDirection: 'row', alignItems: 'center', marginBottom: 18 },
  scoreIcon: { width: 42, height: 42, borderRadius: 15, backgroundColor: palette.paleBlue, alignItems: 'center', justifyContent: 'center' },
  scoreIconText: { color: palette.blue, fontSize: 20 },
  scoreCopy: { flex: 1, marginLeft: 12 },
  cardEyebrow: { fontSize: 9, color: palette.muted, fontWeight: '800', letterSpacing: 1 },
  scoreTitle: { color: palette.ink, fontSize: 16, fontWeight: '700', marginTop: 3 },
  scoreNumber: { color: palette.ink, fontSize: 23, fontWeight: '700' },
  scoreOutOf: { color: palette.muted, fontSize: 12, fontWeight: '500' },
  progressTrack: { height: 8, backgroundColor: '#EAF1F3', borderRadius: 8, overflow: 'hidden' },
  progressFill: { height: 8, borderRadius: 8, backgroundColor: palette.green },
  scoreFootnote: { color: palette.secondary, fontSize: 11, lineHeight: 16, marginTop: 11 },
  sectionHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 13 },
  sectionTitle: { color: palette.ink, fontSize: 17, fontWeight: '700' },
  sectionCount: { color: palette.muted, fontSize: 9, fontWeight: '800', letterSpacing: 1 },
  linkText: { color: '#5D9DB7', fontSize: 12, fontWeight: '700' },
  habitsGrid: { flexDirection: 'row', gap: 12, marginBottom: 25 },
  habitCard: { flex: 1, minHeight: 142, padding: 15, borderRadius: 20, backgroundColor: palette.surface, borderWidth: 1, borderColor: palette.border },
  habitIcon: { width: 34, height: 34, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  habitIconText: { color: palette.ink, fontSize: 18 },
  habitTitle: { color: palette.secondary, fontSize: 12, marginBottom: 4 },
  habitValue: { color: palette.ink, fontSize: 16, fontWeight: '700' },
  habitNote: { color: palette.muted, fontSize: 10, marginTop: 3 },
  tipCard: { flexDirection: 'row', padding: 16, borderRadius: 20, backgroundColor: palette.paleGreen, marginBottom: 12 },
  tipIcon: { width: 38, height: 38, borderRadius: 13, backgroundColor: '#DDEEE3', alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  tipIconText: { color: '#639879', fontSize: 20 },
  tipCopy: { flex: 1, paddingTop: 1 },
  tipTitle: { color: palette.ink, fontSize: 14, fontWeight: '700', marginBottom: 5 },
  tipBody: { color: '#617D70', fontSize: 12, lineHeight: 18 },
  disclaimer: { flexDirection: 'row', gap: 9, padding: 13, borderRadius: 16, backgroundColor: '#EEF4F6', marginTop: 14 },
  disclaimerIcon: { color: '#7397A6', fontSize: 14 },
  disclaimerText: { flex: 1, color: '#708996', fontSize: 10, lineHeight: 15 },
  infoCard: { padding: 16, borderRadius: 18, backgroundColor: palette.paleBlue, marginTop: 12 },
  infoTitle: { color: palette.ink, fontSize: 13, fontWeight: '700', marginBottom: 5 },
  infoText: { color: palette.secondary, fontSize: 11, lineHeight: 17 },
  formCard: { padding: 18, borderRadius: 21, backgroundColor: palette.surface, borderWidth: 1, borderColor: palette.border, marginBottom: 13 },
  formSectionTitle: { color: palette.ink, fontSize: 16, fontWeight: '700', marginBottom: 14 },
  spacedField: { marginTop: 1 },
  fieldLabel: { color: palette.ink, fontSize: 12, fontWeight: '600', marginBottom: 8 },
  helperText: { color: palette.secondary, fontSize: 11, lineHeight: 16, marginBottom: 10 },
  input: { height: 48, borderRadius: 13, backgroundColor: '#F7FAFB', borderWidth: 1, borderColor: palette.border, paddingHorizontal: 13, color: palette.ink, fontSize: 14, marginBottom: 13 },
  multilineInput: { minHeight: 75, height: 75, paddingTop: 12, textAlignVertical: 'top' },
  inputRow: { flexDirection: 'row', gap: 11 },
  inputColumn: { flex: 1 },
  checkRow: { minHeight: 45, flexDirection: 'row', alignItems: 'center', gap: 11 },
  checkbox: { width: 21, height: 21, borderRadius: 7, borderWidth: 1.5, borderColor: '#C6D6DD', alignItems: 'center', justifyContent: 'center' },
  checkboxSelected: { backgroundColor: palette.blue, borderColor: palette.blue },
  checkmark: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  historyAnswers: { gap: 7, marginTop: 8 },
  historyAnswer: { minHeight: 38, justifyContent: 'center', paddingHorizontal: 10, borderRadius: 11, backgroundColor: '#F6FAFB' },
  historyAnswerSelected: { backgroundColor: palette.paleBlue },
  historyAnswerText: { color: '#668A9A', fontSize: 11, fontWeight: '600' },
  consentRow: { flexDirection: 'row', alignItems: 'center', gap: 11, padding: 14, borderRadius: 15, backgroundColor: palette.paleBlue, marginBottom: 12 },
  consentText: { flex: 1, color: palette.ink, fontSize: 11, lineHeight: 17 },
  checkLabel: { color: palette.ink, fontSize: 12, fontWeight: '600' },
  choiceRow: { flexDirection: 'row', gap: 7, marginBottom: 17 },
  choiceChip: { flex: 1, height: 37, borderRadius: 11, borderWidth: 1, borderColor: palette.border, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FAFCFC' },
  choiceChipSelected: { borderColor: palette.blue, backgroundColor: palette.paleBlue },
  choiceText: { color: palette.secondary, fontSize: 10, fontWeight: '600' },
  choiceTextSelected: { color: '#397B96' },
  sleepRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderTopWidth: 1, borderTopColor: palette.border, paddingTop: 15 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  stepButton: { width: 31, height: 31, borderRadius: 11, backgroundColor: palette.paleBlue, justifyContent: 'center', alignItems: 'center' },
  stepText: { color: '#4988A2', fontSize: 19, lineHeight: 22, fontWeight: '500' },
  sleepValue: { color: palette.ink, fontSize: 16, fontWeight: '700', minWidth: 16, textAlign: 'center' },
  toggleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: 16, marginTop: 15, borderTopWidth: 1, borderTopColor: palette.border },
  toggle: { width: 43, height: 25, borderRadius: 14, backgroundColor: '#DCE6EA', justifyContent: 'center', paddingHorizontal: 3 },
  toggleOn: { backgroundColor: palette.green },
  toggleKnob: { width: 19, height: 19, borderRadius: 10, backgroundColor: '#FFFFFF' },
  toggleKnobOn: { alignSelf: 'flex-end' },
  primaryButton: { minHeight: 51, borderRadius: 16, backgroundColor: '#6CAEC8', justifyContent: 'center', alignItems: 'center', paddingHorizontal: 14 },
  primaryButtonText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  secondaryButton: { minHeight: 48, borderRadius: 15, backgroundColor: palette.paleBlue, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 14 },
  secondaryButtonText: { color: '#4B8AA3', fontSize: 13, fontWeight: '700' },
  notice: { color: '#527587', backgroundColor: palette.paleBlue, borderRadius: 13, padding: 12, fontSize: 12, lineHeight: 18, marginTop: 12 },
  smallPrint: { color: palette.muted, fontSize: 10, lineHeight: 15, textAlign: 'center', marginTop: 15, marginBottom: 8 },
  searchInput: { height: 48, borderRadius: 15, borderWidth: 1, borderColor: palette.border, backgroundColor: palette.surface, paddingHorizontal: 15, color: palette.ink, marginBottom: 16 },
  articleCard: { borderRadius: 20, borderWidth: 1, borderColor: palette.border, backgroundColor: palette.surface, padding: 16, marginBottom: 12 },
  articleIcon: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center', marginBottom: 13 },
  articleIconText: { fontSize: 20, color: palette.ink },
  articleCategory: { color: '#6EA7B9', fontSize: 9, fontWeight: '800', letterSpacing: 1, marginBottom: 6 },
  articleTitle: { color: palette.ink, fontSize: 16, lineHeight: 22, fontWeight: '700', marginBottom: 5 },
  articleDescription: { color: palette.secondary, fontSize: 12, lineHeight: 18 },
  articleNote: { color: palette.muted, fontSize: 10, marginTop: 12 },
  emptySearch: { color: palette.secondary, textAlign: 'center', paddingVertical: 28, fontSize: 13 },
  profileCard: { flexDirection: 'row', alignItems: 'center', padding: 17, borderRadius: 20, backgroundColor: palette.surface, borderWidth: 1, borderColor: palette.border, marginBottom: 13 },
  profileAvatar: { width: 48, height: 48, borderRadius: 17, backgroundColor: palette.paleBlue, alignItems: 'center', justifyContent: 'center', marginRight: 13 },
  profileAvatarText: { color: palette.blue, fontSize: 23 },
  profileCopy: { flex: 1 },
  profileName: { color: palette.ink, fontSize: 14, fontWeight: '700' },
  profileHint: { color: palette.secondary, fontSize: 11, lineHeight: 16, marginTop: 4 },
  accountActions: { gap: 9, marginBottom: 14 },
  settingsCard: { padding: 18, borderRadius: 21, backgroundColor: palette.surface, borderWidth: 1, borderColor: palette.border, marginBottom: 13 },
  settingRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  logoutButton: { borderTopWidth: 1, borderTopColor: palette.border, paddingTop: 16, marginTop: 16 },
  logoutText: { color: '#638C9C', fontSize: 12, fontWeight: '700' },
  deleteConfirmation: { padding: 12, marginTop: 10, borderRadius: 13, backgroundColor: '#F8ECEE' },
  deleteButton: { alignSelf: 'flex-start', marginTop: 11 },
  deleteButtonText: { color: '#9D5E68', fontSize: 12, fontWeight: '700' },
  tabBar: { flexDirection: 'row', backgroundColor: palette.surface, borderTopWidth: 1, borderTopColor: palette.border, paddingTop: 10, paddingHorizontal: 6 },
  tabButton: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 48 },
  tabIcon: { color: '#A1B2BA', fontSize: 19, lineHeight: 22 },
  tabIconActive: { color: '#589AB4' },
  tabLabel: { color: '#9AAEB8', fontSize: 9, marginTop: 3 },
  tabLabelActive: { color: '#4D8DA7', fontWeight: '700' },
})
