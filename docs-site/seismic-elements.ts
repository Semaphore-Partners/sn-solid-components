/**
 * Importing a seismic package registers its custom elements as a side effect
 * (createEnhancedElement/createCustomElement run at module top level).
 * Sub-elements ride along: now-button also defines now-button-bare/-iconic/
 * -stateful, now-input defines now-input-url, now-typeahead defines
 * now-typeahead-multi, now-card defines its header/actions/footer/divider,
 * now-label-value defines now-label-value-stacked, and so on.
 */
import '@servicenow/now-accordion';
import '@servicenow/now-alert';
import '@servicenow/now-avatar';
import '@servicenow/now-badge';
import '@servicenow/now-breadcrumbs';
import '@servicenow/now-button';
import '@servicenow/now-card';
import '@servicenow/now-checkbox';
import '@servicenow/now-collapse';
import '@servicenow/now-content-tree';
import '@servicenow/now-dropdown';
import '@servicenow/now-heading';
import '@servicenow/now-highlighted-value';
import '@servicenow/now-icon';
import '@servicenow/now-illustration';
import '@servicenow/now-image';
import '@servicenow/now-input';
import '@servicenow/now-label-value';
import '@servicenow/now-loader';
import '@servicenow/now-modal';
import '@servicenow/now-progress-bar';
import '@servicenow/now-radio-buttons';
import '@servicenow/now-rich-text';
import '@servicenow/now-select';
import '@servicenow/now-split-button';
import '@servicenow/now-tabs';
import '@servicenow/now-template-message';
import '@servicenow/now-textarea';
import '@servicenow/now-text-link';
import '@servicenow/now-toggle';
import '@servicenow/now-tooltip';
import '@servicenow/now-typeahead';
