// Keep the shared game styling in the document's initial dependency graph.
// This avoids relying on an async chunk preload to attach CSS after startup.
import './styles.css';
import './ui/react/mailbox.css';
import './startup-loader.js';
