import { AssessmentShell } from '../components/AssessmentShell';
import { HabibFooter } from '../components/brand/HabibFooter';

export function App() {
  return (
    <main className="app">
      <div className="app__body">
        <AssessmentShell />
      </div>
      <HabibFooter />
    </main>
  );
}
