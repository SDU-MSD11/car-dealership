const React = require('react');
const { View } = require('react-native');

const insets = { top: 0, right: 0, bottom: 0, left: 0 };
const frame = { x: 0, y: 0, width: 390, height: 844 };

const SafeAreaProvider = ({ children }) => React.createElement(React.Fragment, null, children);
const SafeAreaView = (props) => React.createElement(View, props);
const SafeAreaInsetsContext = React.createContext(insets);
const SafeAreaFrameContext = React.createContext(frame);

module.exports = {
  SafeAreaProvider,
  SafeAreaView,
  SafeAreaInsetsContext,
  SafeAreaFrameContext,
  useSafeAreaInsets: jest.fn(() => insets),
  useSafeAreaFrame: jest.fn(() => frame),
  initialWindowMetrics: { insets, frame },
};
