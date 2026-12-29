import { LogBox } from 'react-native';
import { registerRootComponent } from 'expo';

import App from './App';
// Register top-level background tasks
import './src/services/tracker/background-location.task';

LogBox.ignoreLogs([
  'Internal React error: Expected static flag was missing',
]);

// registerRootComponent calls AppRegistry.registerComponent('main', () => App);
// It also ensures that whether you load the app in Expo Go or in a native build,
// the environment is set up appropriately
registerRootComponent(App);

