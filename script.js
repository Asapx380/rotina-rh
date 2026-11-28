import { renderIcons } from './js/components/icons.js';
import { initNavigation } from './js/components/navigation.js';
import { enableKeyboardUploads, runAction } from './js/utils/dom.js';
import { initAppearance } from './js/features/appearance.js';
import { initDocumentEditor } from './js/features/document-editor.js';
import { initPDFOrganizer } from './js/features/pdf-organizer.js';
import { initCases } from './js/features/cases.js';
import { initTemplates } from './js/features/templates.js';
import { initCompanySettings } from './js/features/company-settings.js';
import { initWorkspace } from './js/features/workspace.js';
import { initOffline } from './js/features/offline.js';

async function initialize() {
  renderIcons();
  enableKeyboardUploads();
  initAppearance();
  await initTemplates();
  const editor = await initDocumentEditor();
  const pdf = await initPDFOrganizer();
  await initCases();
  await initCompanySettings({ flushDraft: editor.flush });
  initWorkspace(editor, pdf);
  initNavigation();
  initOffline();
}

runAction(initialize);
