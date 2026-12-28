import { useLocalSearchParams } from 'expo-router';
import { AUTH_MODES, LoginRegisterForm } from './LoginRegisterForm';
import type { AuthMode } from './LoginRegisterForm';

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

/** Reads the route params and renders the login form. Shared by the login route of every tab stack. */
export const LoginRegisterRoute = () => {
  const params = useLocalSearchParams<{ carId?: string; next?: string; mode?: string }>();
  const mode = first(params.mode) as AuthMode | undefined;
  return (
    <LoginRegisterForm
      carId={first(params.carId) || undefined}
      next={first(params.next)}
      mode={mode && AUTH_MODES.includes(mode) ? mode : 'login'}
    />
  );
};
