import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppStore } from '../store/useAppStore';
import { Package, Lock, Mail, AlertCircle, Cpu, Shield, Zap, UserPlus, ExternalLink, User, Bike } from 'lucide-react';
import axios from 'axios';
import { API_BASE, authApi } from '../api/api';

export default function LoginPage() {
  const { login, authLoading, authError } = useAppStore();
  const navigate = useNavigate();
  const [isRegistering, setIsRegistering] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [role, setRole] = useState<'USER' | 'COURIER'>('USER');
  const [error, setError] = useState('');
  const [gatewayUp, setGatewayUp] = useState<boolean | null>(null);
  const [registerSuccess, setRegisterSuccess] = useState(false);

  useEffect(() => {
    // Очистить устаревшие данные аутентификации при загрузке страницы
    localStorage.removeItem('token');
    localStorage.removeItem('user');

    const check = () => {
      axios.get(`${API_BASE}/actuator/health`, { timeout: 3000 })
        .then(() => setGatewayUp(true))
        .catch(() => setGatewayUp(false));
    };
    check();
    const t = setInterval(check, 15_000);
    return () => clearInterval(t);
  }, []);

  const accounts = [
    { email: 'user@delivery.com', role: 'Пользователь', color: 'from-blue-600 to-blue-700', icon: '👤' },
    { email: 'courier@delivery.com', role: 'Курьер', color: 'from-orange-600 to-orange-700', icon: '🛵' },
    { email: 'admin@delivery.com', role: 'Администратор', color: 'from-purple-600 to-purple-700', icon: '⚙️' },
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setRegisterSuccess(false);

    if (isRegistering) {
      // Регистрация
      if (!firstName.trim() || !lastName.trim()) {
        setError('Введите имя и фамилию');
        return;
      }
      if (password.length < 6) {
        setError('Пароль должен быть не менее 6 символов');
        return;
      }
      try {
        await authApi.register(email, password, firstName, lastName, role);
        setRegisterSuccess(true);
        setIsRegistering(false);
        // Автозаполнение для входа
      } catch (err: unknown) {
        const msg = (err as { response?: { data?: { message?: string } } })
          ?.response?.data?.message ?? 'Ошибка регистрации';
        setError(msg);
      }
      return;
    }

    // Вход
    const ok = await login(email, password || 'password');
    if (!ok) setError(authError ?? 'Неверный email или пароль');
    else navigate('/');
  };

  const quickLogin = (acc: { email: string }) => {
    setEmail(acc.email);
    setPassword('password');
    setIsRegistering(false);
    setError('');
    setRegisterSuccess(false);
  };

  const openInNewTab = () => {
    window.open('/login', '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="min-h-screen bg-gray-950 flex flex-col">
      {/* Шапка */}
      <div className="border-b border-gray-800 px-6 py-4">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 bg-gradient-to-br from-orange-500 to-red-600 rounded-xl flex items-center justify-center">
            <Package className="w-5 h-5 text-white" />
          </div>
          <div>
            <span className="text-white font-bold text-lg">DeliveryOS</span>
            <span className="ml-2 text-xs text-gray-500 font-mono">v1.0.0-SNAPSHOT</span>
          </div>
          <div className="ml-auto flex items-center gap-2">
            {gatewayUp === null ? (
              <span className="flex items-center gap-1.5 text-xs text-gray-400 bg-gray-800/50 border border-gray-700/50 px-2.5 py-1 rounded-full">
                <span className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-pulse" />
                Проверка сервисов…
              </span>
            ) : gatewayUp ? (
              <span className="flex items-center gap-1.5 text-xs text-emerald-400 bg-emerald-950/50 border border-emerald-800/50 px-2.5 py-1 rounded-full">
                <span className="w-1.5 h-1.5 bg-emerald-400 rounded-full animate-pulse" />
                Все сервисы работают
              </span>
            ) : (
              <span className="flex items-center gap-1.5 text-xs text-red-400 bg-red-950/50 border border-red-800/50 px-2.5 py-1 rounded-full">
                <span className="w-1.5 h-1.5 bg-red-400 rounded-full animate-pulse" />
                Сервисы недоступны
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="flex flex-1 items-center justify-center p-6">
        <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-2 gap-8 items-center">

          {/* Слева — информация */}
          <div className="hidden lg:block space-y-6">
            <div>
              <h1 className="text-4xl font-bold text-white leading-tight">
                Микросервисная<br />
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-orange-400 to-red-500">
                  система доставки
                </span>
              </h1>
              <p className="mt-3 text-gray-400 text-base leading-relaxed">
                Дипломный проект: отказоустойчивая архитектура с паттернами
                Circuit Breaker, Retry и Fallback на базе Spring Boot + Kafka.
              </p>
            </div>

            <div className="space-y-3">
              {[
                { icon: <Shield className="w-4 h-4 text-blue-400" />, label: 'Circuit Breaker (Resilience4j)', desc: 'Автоматическое размыкание цепи при сбоях' },
                { icon: <Zap className="w-4 h-4 text-amber-400" />, label: 'Retry + Fallback', desc: 'Повторные попытки и graceful degradation' },
                { icon: <Cpu className="w-4 h-4 text-purple-400" />, label: 'Apache Kafka', desc: 'Асинхронная обработка событий заказа' },
              ].map((f) => (
                <div key={f.label} className="flex items-start gap-3 p-3 rounded-xl bg-gray-900 border border-gray-800">
                  <div className="w-8 h-8 rounded-lg bg-gray-800 flex items-center justify-center flex-shrink-0 mt-0.5">
                    {f.icon}
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-white">{f.label}</p>
                    <p className="text-xs text-gray-500 mt-0.5">{f.desc}</p>
                  </div>
                </div>
              ))}
            </div>

            {/* Пилюли технологического стека */}
            <div className="flex flex-wrap gap-2">
              {['Spring Boot 3', 'PostgreSQL 15', 'Apache Kafka', 'Redis', 'Resilience4j', 'Docker', 'Flyway', 'Actuator'].map((t) => (
                <span key={t} className="text-xs font-mono text-gray-400 bg-gray-900 border border-gray-800 px-2.5 py-1 rounded-md">
                  {t}
                </span>
              ))}
            </div>
          </div>

          {/* Справа — форма */}
          <div className="bg-gray-900 border border-gray-800 rounded-2xl p-8 shadow-2xl">
            <div className="flex items-center justify-between mb-1">
              <h2 className="text-xl font-bold text-white">{isRegistering ? 'Регистрация' : 'Вход в систему'}</h2>
              <button
                onClick={openInNewTab}
                className="text-xs flex items-center gap-1 text-orange-400 hover:text-orange-300 transition-colors"
                title="Открыть вход в новой вкладке для тестирования"
              >
                <ExternalLink className="w-3 h-3" />
                Новая вкладка
              </button>
            </div>
            <p className="text-gray-500 text-sm mb-6">
              {isRegistering ? 'Создайте новый аккаунт' : 'Выберите роль для демонстрации'}
            </p>

            {/* Кнопки быстрого входа */}
            {!isRegistering && (
              <div className="grid grid-cols-3 gap-2 mb-6">
                {accounts.map((acc) => (
                  <button
                    key={acc.email}
                    onClick={() => quickLogin(acc)}
                    className={`bg-gradient-to-b ${acc.color} text-white rounded-xl py-3 px-2 text-center hover:opacity-90 transition-opacity cursor-pointer`}
                  >
                    <div className="text-2xl mb-1">{acc.icon}</div>
                    <div className="text-xs font-semibold leading-tight">{acc.role}</div>
                  </button>
                ))}
              </div>
            )}

            {/* Переключение вход/регистрация */}
            <div className="flex items-center gap-2 mb-6">
              <button
                onClick={() => { setIsRegistering(false); setError(''); setRegisterSuccess(false); }}
                className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-colors ${!isRegistering ? 'bg-orange-500/20 text-orange-400 border border-orange-500/50' : 'text-gray-400 hover:text-white'}`}
              >
                Вход
              </button>
              <button
                onClick={() => { setIsRegistering(true); setError(''); setRegisterSuccess(false); }}
                className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-colors ${isRegistering ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/50' : 'text-gray-400 hover:text-white'}`}
              >
                Регистрация
              </button>
            </div>

            {registerSuccess && (
              <div className="flex items-center gap-2 text-emerald-400 bg-emerald-950/50 border border-emerald-800/50 rounded-xl px-4 py-3 text-sm mb-4">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                Регистрация успешна! Теперь войдите.
              </div>
            )}

            <div className="relative mb-6">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-gray-800" />
              </div>
              <div className="relative flex justify-center text-xs text-gray-600">
                <span className="bg-gray-900 px-3">{isRegistering ? 'или зарегистрируйтесь' : 'или введите вручную'}</span>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {isRegistering && (
                <>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-gray-400 mb-1.5 uppercase tracking-wider">Имя</label>
                    <div className="relative">
                      <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                      <input
                        type="text"
                        value={firstName}
                        onChange={(e) => setFirstName(e.target.value)}
                        placeholder="Иван"
                        className="w-full bg-gray-800 border border-gray-700 rounded-xl pl-10 pr-4 py-3 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-orange-500 transition-colors"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-400 mb-1.5 uppercase tracking-wider">Фамилия</label>
                    <div className="relative">
                      <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                      <input
                        type="text"
                        value={lastName}
                        onChange={(e) => setLastName(e.target.value)}
                        placeholder="Иванов"
                        className="w-full bg-gray-800 border border-gray-700 rounded-xl pl-10 pr-4 py-3 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-orange-500 transition-colors"
                      />
                    </div>
                  </div>
                </div>

                {/* Выбор роли */}
                <div>
                  <label className="block text-xs font-semibold text-gray-400 mb-1.5 uppercase tracking-wider">Роль</label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setRole('USER')}
                      className={`flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-semibold transition-all border ${
                        role === 'USER'
                          ? 'bg-blue-500/20 border-blue-500/50 text-blue-400'
                          : 'bg-gray-800 border-gray-700 text-gray-400 hover:border-gray-600'
                      }`}
                    >
                      <User className="w-4 h-4" />
                      Пользователь
                    </button>
                    <button
                      type="button"
                      onClick={() => setRole('COURIER')}
                      className={`flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-semibold transition-all border ${
                        role === 'COURIER'
                          ? 'bg-orange-500/20 border-orange-500/50 text-orange-400'
                          : 'bg-gray-800 border-gray-700 text-gray-400 hover:border-gray-600'
                      }`}
                    >
                      <Bike className="w-4 h-4" />
                      Курьер
                    </button>
                  </div>
                </div>
                </>
              )}

              <div>
                <label className="block text-xs font-semibold text-gray-400 mb-1.5 uppercase tracking-wider">Email</label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={isRegistering ? 'your@email.com' : 'user@delivery.com'}
                    className="w-full bg-gray-800 border border-gray-700 rounded-xl pl-10 pr-4 py-3 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-orange-500 transition-colors"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-400 mb-1.5 uppercase tracking-wider">Пароль</label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={isRegistering ? 'Минимум 6 символов' : 'password'}
                    className="w-full bg-gray-800 border border-gray-700 rounded-xl pl-10 pr-4 py-3 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-orange-500 transition-colors"
                  />
                </div>
                {!isRegistering && (
                  <p className="text-xs text-gray-600 mt-1.5">Пароль для всех тестовых аккаунтов: <code className="text-gray-400">password</code></p>
                )}
              </div>

              {error && (
                <div className="flex items-center gap-2 text-red-400 bg-red-950/50 border border-red-800/50 rounded-xl px-4 py-3 text-sm">
                  <AlertCircle className="w-4 h-4 flex-shrink-0" />
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={authLoading || !email}
                className={`w-full font-semibold rounded-xl py-3 text-sm transition-all shadow-lg disabled:opacity-50 disabled:cursor-not-allowed text-white ${
                  isRegistering
                    ? 'bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 shadow-emerald-500/20'
                    : 'bg-gradient-to-r from-orange-500 to-red-600 hover:from-orange-600 hover:to-red-700 shadow-orange-500/20'
                }`}
              >
                {authLoading ? (
                  <span className="flex items-center justify-center gap-2">
                    <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    {isRegistering ? 'Регистрация...' : 'Аутентификация...'}
                  </span>
                ) : (
                  <span className="flex items-center justify-center gap-2">
                    {isRegistering ? <UserPlus className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
                    {isRegistering ? 'Зарегистрироваться' : 'Войти в систему'}
                  </span>
                )}
              </button>
            </form>

            <p className="text-center text-xs text-gray-600 mt-5">
              JWT · Spring Security · BCrypt · Role-based Access · Kafka Events
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
