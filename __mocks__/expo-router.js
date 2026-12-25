const React = require('react');

const passthrough = ({ children }) => React.createElement(React.Fragment, null, children);

const Tabs = jest.fn(passthrough);
Tabs.Screen = jest.fn(() => null);

const Stack = jest.fn(passthrough);
Stack.Screen = jest.fn(() => null);

const Slot = jest.fn(passthrough);

const router = {
  push: jest.fn(),
  replace: jest.fn(),
  back: jest.fn(),
  canGoBack: jest.fn(() => true),
  navigate: jest.fn(),
  setParams: jest.fn(),
  dismissTo: jest.fn(),
};

const navigation = { getState: jest.fn(() => ({ index: 0, routes: [{ name: 'login-register' }] })) };
const useNavigation = jest.fn(() => navigation);
const useRouter = jest.fn(() => router);
const useLocalSearchParams = jest.fn(() => ({}));
const useGlobalSearchParams = jest.fn(() => ({}));
const usePathname = jest.fn(() => '/');
const useFocusEffect = jest.fn();
const Redirect = jest.fn(() => null);
const Link = jest.fn(passthrough);

module.exports = {
  Stack,
  Tabs,
  Slot,
  Link,
  Redirect,
  router,
  useRouter,
  useNavigation,
  navigation,
  useLocalSearchParams,
  useGlobalSearchParams,
  usePathname,
  useFocusEffect,
};
