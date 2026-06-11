import { useEffect, useState } from 'react';
import { useStore } from 'zustand';
import { sessionStore } from '@/lib/session';

export default function App() {
  const status = useStore(sessionStore, (s) => s.status);
  const error = useStore(sessionStore, (s) => s.error);
  const signIn = useStore(sessionStore, (s) => s.signIn);
  const signOut = useStore(sessionStore, (s) => s.signOut);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  useEffect(() => {
    void sessionStore.getState().init();
  }, []);

  if (status === 'authed') {
    return (
      <div className="w-72 p-4 text-sm">
        <h1 className="text-base font-semibold">Kyoli</h1>
        <p className="mt-2 text-gray-600">Đã đăng nhập</p>
        <button
          type="button"
          onClick={() => void signOut()}
          className="mt-3 w-full rounded bg-gray-800 py-1.5 text-white hover:bg-gray-700"
        >
          Đăng xuất
        </button>
      </div>
    );
  }

  const loading = status === 'loading';

  return (
    <div className="w-72 p-4 text-sm">
      <h1 className="text-base font-semibold">Kyoli</h1>
      <form
        className="mt-3 flex flex-col gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void signIn(email, password);
        }}
      >
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Email"
          autoComplete="username"
          className="rounded border border-gray-300 px-2 py-1.5 outline-none focus:border-gray-500"
        />
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Mật khẩu"
          autoComplete="current-password"
          className="rounded border border-gray-300 px-2 py-1.5 outline-none focus:border-gray-500"
        />
        {status === 'error' && error && (
          <p className="text-xs text-red-600">{error}</p>
        )}
        <button
          type="submit"
          disabled={loading}
          className="rounded bg-blue-600 py-1.5 text-white hover:bg-blue-500 disabled:opacity-50"
        >
          {loading ? 'Đang đăng nhập…' : 'Đăng nhập'}
        </button>
      </form>
    </div>
  );
}
