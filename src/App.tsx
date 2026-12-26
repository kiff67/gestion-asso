import { Redirect, Route } from 'react-router-dom';
import {
  IonApp,
  IonIcon,
  IonLabel,
  IonRouterOutlet,
  IonTabBar,
  IonTabButton,
  IonTabs,
  setupIonicReact,
} from '@ionic/react';
import { IonReactHashRouter, IonReactRouter } from '@ionic/react-router';

// Routage par # pour les hébergements sans réécriture d'URL (VITE_HASH_ROUTER=1)
const Router = import.meta.env.VITE_HASH_ROUTER ? IonReactHashRouter : IonReactRouter;
import { calendar, home, people, settings, wallet } from 'ionicons/icons';

import ServerGate from './components/ServerGate';
import SyncStatus from './components/SyncStatus';
import Dashboard from './pages/Dashboard';
import Members from './pages/Members';
import MemberDetail from './pages/MemberDetail';
import Events from './pages/Events';
import EventDetail from './pages/EventDetail';
import Treasury from './pages/Treasury';
import SettingsPage from './pages/Settings';
import Donations from './pages/Donations';
import ReportPage from './pages/Report';
import ThemeToggle from './components/ThemeToggle';

/* CSS Ionic */
import '@ionic/react/css/core.css';
import '@ionic/react/css/normalize.css';
import '@ionic/react/css/structure.css';
import '@ionic/react/css/typography.css';
import '@ionic/react/css/padding.css';
import '@ionic/react/css/float-elements.css';
import '@ionic/react/css/text-alignment.css';
import '@ionic/react/css/text-transformation.css';
import '@ionic/react/css/flex-utils.css';
import '@ionic/react/css/display.css';
import '@ionic/react/css/palettes/dark.class.css';
import '@fontsource/poppins/400.css';
import '@fontsource/poppins/500.css';
import '@fontsource/poppins/600.css';
import '@fontsource/nunito/600.css';
import '@fontsource/nunito/700.css';
import './theme/variables.css';

setupIonicReact();

const App: React.FC = () => (
  <IonApp>
    <ServerGate>
      <Router>
        <IonTabs>
          <IonRouterOutlet>
            <Route exact path="/accueil" component={Dashboard} />
            <Route exact path="/membres" component={Members} />
            <Route exact path="/membres/:id" component={MemberDetail} />
            <Route exact path="/evenements" component={Events} />
            <Route exact path="/evenements/:id" component={EventDetail} />
            <Route exact path="/tresorerie" component={Treasury} />
            <Route exact path="/dons" component={Donations} />
            <Route exact path="/bilan" component={ReportPage} />
            <Route exact path="/parametres" component={SettingsPage} />
            <Route exact path="/">
              <Redirect to="/accueil" />
            </Route>
          </IonRouterOutlet>
          <IonTabBar slot="top" className="main-nav">
            <IonTabButton tab="accueil" href="/accueil">
              <IonIcon icon={home} />
              <IonLabel>Accueil</IonLabel>
            </IonTabButton>
            <IonTabButton tab="membres" href="/membres">
              <IonIcon icon={people} />
              <IonLabel>Membres</IonLabel>
            </IonTabButton>
            <IonTabButton tab="evenements" href="/evenements">
              <IonIcon icon={calendar} />
              <IonLabel>Événements</IonLabel>
            </IonTabButton>
            <IonTabButton tab="tresorerie" href="/tresorerie">
              <IonIcon icon={wallet} />
              <IonLabel>Trésorerie</IonLabel>
            </IonTabButton>
            <IonTabButton tab="parametres" href="/parametres">
              <IonIcon icon={settings} />
              <IonLabel>Réglages</IonLabel>
            </IonTabButton>
          </IonTabBar>
        </IonTabs>
      </Router>
      {/* en dehors de la barre d'onglets (qui n'accepte que des onglets), mais affiché dedans, à droite */}
      <ThemeToggle />
      <SyncStatus />
    </ServerGate>
  </IonApp>
);

export default App;
