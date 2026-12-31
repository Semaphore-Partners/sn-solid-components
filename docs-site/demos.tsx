import { createSignal } from 'solid-js';
import type { JSX } from '@solidjs/web';
import {
  Accordion, AccordionItem, Alert, Avatar, Badge, Breadcrumbs,
  Button, ButtonBare, ButtonIconic, ButtonStateful,
  Card, CardHeader, CardDivider, CardFooter,
  Checkbox, Collapse, ContentTree, Dropdown, Heading, HighlightedValue,
  Icon, Illustration, Image, Input, InputUrl, LabelValue, LabelValueStacked,
  Loader, Modal, ProgressBar, RadioButtons, RichText, Select, SplitButton,
  Tabs, TemplateMessage, Textarea, TextLink, Toggle, Tooltip, Typeahead, TypeaheadMulti,
} from '@lib';

type Log = (name: string, payload: unknown) => void;

export interface Demo {
  id: string;
  title: string;
  /** custom element tag or API name shown under the heading */
  tag: string;
  note?: string;
  code: string;
  /** present = live demo; absent = docs-only */
  render?: (log: Log) => JSX.Element;
  hasEvents?: boolean;
}

export interface Category {
  title: string;
  demos: Demo[];
}

/*
 * Sample data. Deliberately incident-shaped so the demos read like a real
 * form rather than "Option 1 / Option 2", and so pre-selected values show
 * what each component looks like holding data.
 */

const CATEGORIES = [
  { id: 'hardware', label: 'Hardware', icon: 'laptop-outline' },
  { id: 'software', label: 'Software', icon: 'window-outline' },
  { id: 'network', label: 'Network', icon: 'globe-outline' },
  { id: 'access', label: 'Access request', icon: 'key-outline' },
  { id: 'facilities', label: 'Facilities', disabled: true },
];

const USERS = [
  { id: 'abel.tuter', label: 'Abel Tuter', sublabel: 'Service Desk' },
  { id: 'beth.anglin', label: 'Beth Anglin', sublabel: 'Network Operations' },
  { id: 'charlie.whitherspoon', label: 'Charlie Whitherspoon', sublabel: 'Field Services' },
  { id: 'don.goodliffe', label: 'Don Goodliffe', sublabel: 'Database Administration' },
];

const RECORD_ACTIONS = [
  { id: 'assign', label: 'Assign to me', icon: 'user-outline' },
  { id: 'attach', label: 'Add attachment', icon: 'document-outline' },
  { id: 'kb', label: 'Attach knowledge article', icon: 'book-outline' },
  { id: 'delete', label: 'Delete', icon: 'trash-outline', disabled: true },
];

const TREE = [
  { id: 'catalog', label: 'Service Catalog', icon: 'folder-outline', children: [
    { id: 'hardware', label: 'Hardware', children: [
      { id: 'laptops', label: 'Laptops' },
      { id: 'monitors', label: 'Monitors' },
    ]},
    { id: 'software', label: 'Software', children: [
      { id: 'licenses', label: 'License requests' },
    ]},
  ]},
  { id: 'kb', label: 'Knowledge Base', icon: 'book-outline', children: [
    { id: 'kb-it', label: 'IT Support' },
  ]},
];

// ─────────────────────────── Actions ───────────────────────────

const actions: Demo[] = [
  {
    id: 'button', title: 'Button', tag: 'now-button',
    code: `<Button label="Save" variant="primary" onClicked={(payload) => …} />
<Button label="Secondary" variant="secondary" />
<Button label="Delete" variant="primary-negative" icon="trash-fill" />
<Button label="Disabled" disabled />`,
    render: (log) => (
      <>
        <Button label="Save" variant="primary" onClicked={(p) => log('onClicked', p)} />
        <Button label="Secondary" variant="secondary" onClicked={(p) => log('onClicked', p)} />
        <Button label="Delete" variant="primary-negative" icon="trash-fill" onClicked={(p) => log('onClicked', p)} />
        <Button label="Disabled" disabled />
      </>
    ),
  },
  {
    id: 'button-bare', title: 'ButtonBare', tag: 'now-button-bare',
    code: `<ButtonBare label="Bare action" variant="primary" iconStart="gear-fill"
  onClicked={(payload) => …} />`,
    render: (log) => (
      <ButtonBare label="Bare action" variant="primary" iconStart="gear-fill" onClicked={(p) => log('onClicked', p)} />
    ),
  },
  {
    id: 'button-iconic', title: 'ButtonIconic', tag: 'now-button-iconic',
    code: `<ButtonIconic icon="gear-fill" variant="secondary" tooltipContent="Settings"
  configAria={{ 'aria-label': 'Settings' }} onClicked={(payload) => …} />`,
    render: (log) => (
      <ButtonIconic icon="gear-fill" variant="secondary" tooltipContent="Settings"
        configAria={{ 'aria-label': 'Settings' }} onClicked={(p) => log('onClicked', p)} />
    ),
  },
  {
    id: 'button-stateful', title: 'ButtonStateful', tag: 'now-button-stateful',
    code: `<ButtonStateful icon="star-fill" manageSelected
  configAria={{ 'aria-label': 'Favorite' }}
  onSelectedSet={({ value }) => …} />`,
    render: (log) => (
      <ButtonStateful icon="star-fill" manageSelected
        configAria={{ 'aria-label': 'Favorite' }}
        onSelectedSet={(p) => log('onSelectedSet', p)} />
    ),
  },
  {
    id: 'split-button', title: 'SplitButton', tag: 'now-split-button',
    code: `<SplitButton label="Resolve" variant="primary" items={RECORD_ACTIONS}
  onPrimaryClicked={(payload) => …} onItemClicked={({ item }) => …} />`,
    render: (log) => (
      <SplitButton label="Resolve" variant="primary" items={RECORD_ACTIONS}
        onPrimaryClicked={(p) => log('onPrimaryClicked', p)}
        onItemClicked={(p) => log('onItemClicked', p)} />
    ),
  },
  {
    id: 'dropdown', title: 'Dropdown', tag: 'now-dropdown',
    code: `<Dropdown items={RECORD_ACTIONS} placeholder="Actions" select="none" icon="gear-fill"
  onItemClicked={({ item }) => …} onOpenedSet={({ value }) => …} />

<Dropdown items={CATEGORIES} placeholder="Category" select="single"
  selectedItems={['network']} onItemClicked={({ item }) => …} />`,
    note: 'The trigger text comes from placeholder. The separate field `label` prop needs a newer seismic build than the published packages.',
    render: (log) => (
      <>
        <Dropdown items={RECORD_ACTIONS} placeholder="Actions" select="none" icon="gear-fill"
          onItemClicked={(p) => log('onItemClicked', p)}
          onOpenedSet={(p) => log('onOpenedSet', p)} />
        <Dropdown items={CATEGORIES} placeholder="Category" select="single"
          selectedItems={['network']}
          onItemClicked={(p) => log('onItemClicked', p)} />
      </>
    ),
  },
  {
    id: 'text-link', title: 'TextLink', tag: 'now-text-link',
    code: `<TextLink label="Documentation" href="#" iconEnd="arrow-right-fill"
  onClicked={(payload) => …} />`,
    render: (log) => (
      <TextLink label="Documentation" href="#text-link" iconEnd="arrow-right-fill" onClicked={(p) => log('onClicked', p)} />
    ),
  },
];

// ─────────────────────────── Forms ───────────────────────────

function CheckboxDemo(props: { log: Log }) {
  const [checked, setChecked] = createSignal<boolean>(true);
  return (
    <>
      <Checkbox label="Email me on update" checked={checked()} manageChecked
        onCheckedSet={(p) => { setChecked(p.value); props.log('onCheckedSet', p); }} />
      <Checkbox label="Include in weekly report" checked="indeterminate" manageChecked
        onCheckedSet={(p) => props.log('onCheckedSet', p)} />
    </>
  );
}

function ModalDemo(props: { log: Log }) {
  const [opened, setOpened] = createSignal(false);
  return (
    <>
      <Button label="Open modal" variant="secondary" onClicked={() => setOpened(true)} />
      <Modal opened={opened()} headerLabel="Confirm change" size="sm"
        content="Apply this change to the record?"
        footerActions={[{ label: 'Cancel', variant: 'secondary' }, { label: 'Apply', variant: 'primary' }]}
        onFooterActionClicked={(p) => { props.log('onFooterActionClicked', p); setOpened(false); }}
        onOpenedSet={(p) => { setOpened(p.value); props.log('onOpenedSet', p); }} />
    </>
  );
}

const forms: Demo[] = [
  {
    id: 'input', title: 'Input', tag: 'now-input',
    code: `<Input label="Short description" name="short_description" required
  value="Printer on 3rd floor is offline" manageValue
  helperContent="Payload-first: onValueSet receives { name, value }"
  onValueSet={({ name, value }) => …} />`,
    render: (log) => (
      <Input label="Short description" name="short_description" required
        value="Printer on 3rd floor is offline" manageValue
        helperContent="Payload-first: onValueSet receives { name, value }"
        onValueSet={(p) => log('onValueSet', p)} />
    ),
  },
  {
    id: 'input-url', title: 'InputUrl', tag: 'now-input-url',
    code: `<InputUrl label="Knowledge article" name="kb_url" manageValue
  value="https://support.example.com/kb/KB0010021"
  onValueSet={({ name, value }) => …} />`,
    render: (log) => (
      <InputUrl label="Knowledge article" name="kb_url" manageValue
        value="https://support.example.com/kb/KB0010021"
        onValueSet={(p) => log('onValueSet', p)} />
    ),
  },
  {
    id: 'textarea', title: 'Textarea', tag: 'now-textarea',
    code: `<Textarea label="Work notes" name="work_notes" rows={3} showCounter maxlength={200}
  manageValue value="Swapped the toner cartridge; still reporting a paper jam."
  onValueSet={({ name, value }) => …} />`,
    render: (log) => (
      <Textarea label="Work notes" name="work_notes" rows={3} showCounter maxlength={200}
        manageValue value="Swapped the toner cartridge; still reporting a paper jam."
        onValueSet={(p) => log('onValueSet', p)} />
    ),
  },
  {
    id: 'checkbox', title: 'Checkbox', tag: 'now-checkbox',
    code: `const [checked, setChecked] = createSignal(true);
<Checkbox label="Email me on update" checked={checked()} manageChecked
  onCheckedSet={({ value }) => setChecked(value)} />

<Checkbox label="Include in weekly report" checked="indeterminate" manageChecked />`,
    render: (log) => <CheckboxDemo log={log} />,
  },
  {
    id: 'toggle', title: 'Toggle', tag: 'now-toggle',
    code: `<Toggle label="Notify on update" checked manageChecked
  onCheckedSet={({ value }) => …} />`,
    render: (log) => (
      <>
        <Toggle label="Notify on update" checked manageChecked
          onCheckedSet={(p) => log('onCheckedSet', p)} />
        <Toggle label="Auto-close when resolved" manageChecked
          onCheckedSet={(p) => log('onCheckedSet', p)} />
      </>
    ),
  },
  {
    id: 'radio-buttons', title: 'RadioButtons', tag: 'now-radio-buttons',
    code: `<RadioButtons name="priority" label="Priority" layout="horizontal"
  value="p2" manageValue
  options={[
    { id: 'p1', label: '1 - High' },
    { id: 'p2', label: '2 - Medium' },
    { id: 'p3', label: '3 - Low' },
  ]}
  onValueSet={({ name, value }) => …} />`,
    render: (log) => (
      <RadioButtons name="priority" label="Priority" layout="horizontal"
        value="p2" manageValue
        options={[{ id: 'p1', label: '1 - High' }, { id: 'p2', label: '2 - Medium' }, { id: 'p3', label: '3 - Low' }]}
        onValueSet={(p) => log('onValueSet', p)} />
    ),
  },
  {
    id: 'select', title: 'Select', tag: 'now-select',
    code: `const CATEGORIES = [
  { id: 'hardware',   label: 'Hardware',       icon: 'laptop-outline' },
  { id: 'software',   label: 'Software',       icon: 'window-outline' },
  { id: 'network',    label: 'Network',        icon: 'globe-outline' },
  { id: 'access',     label: 'Access request', icon: 'key-outline' },
  { id: 'facilities', label: 'Facilities',     disabled: true },
];

// pre-selected
<Select label="Category" items={CATEGORIES} selectedItem="network"
  onSelectedItemSet={({ value, item }) => …} />

// no selection, with type-ahead filtering over the same list
<Select label="Category" items={CATEGORIES} search="contains"
  onSelectedItemSet={({ value, item }) => …} />`,
    note: 'Open either field to see all five options — items carry icons, and Facilities is disabled.',
    render: (log) => (
      <>
        <Select label="Category" items={CATEGORIES} selectedItem="network"
          onSelectedItemSet={(p) => log('onSelectedItemSet', p)} />
        <Select label="Category (searchable)" items={CATEGORIES} search="contains"
          onSelectedItemSet={(p) => log('onSelectedItemSet', p)} />
      </>
    ),
  },
  {
    id: 'typeahead', title: 'Typeahead', tag: 'now-typeahead',
    code: `// selectedItem is the id; value is the text shown in the field
<Typeahead label="Assigned to" items={USERS}
  selectedItem="beth.anglin" value="Beth Anglin" manageSelectedItem manageValue
  placeholder="Start typing a name…"
  onSelectedItemSet={({ value, item }) => …} />`,
    note: 'selectedItem holds the id and value holds the displayed text — set both to show a pre-selected field.',
    render: (log) => (
      <Typeahead label="Assigned to" items={USERS}
        selectedItem="beth.anglin" value="Beth Anglin" manageSelectedItem manageValue
        placeholder="Start typing a name…"
        onSelectedItemSet={(p) => log('onSelectedItemSet', p)} />
    ),
  },
  {
    id: 'typeahead-multi', title: 'TypeaheadMulti', tag: 'now-typeahead-multi',
    code: `// selectedItems holds whole items, not ids
<TypeaheadMulti label="Watch list" items={USERS}
  selectedItems={[USERS[0], USERS[3]]}
  onSelectedItemsSet={({ value }) => …} />`,
    note: 'selectedItems takes full item objects — passing bare ids renders label-less chips.',
    render: (log) => (
      <TypeaheadMulti label="Watch list" items={USERS}
        selectedItems={[USERS[0], USERS[3]]}
        onSelectedItemsSet={(p: any) => log('onSelectedItemsSet', p)} />
    ),
  },
  {
    id: 'datetime', title: 'DateTime', tag: 'now-datetime',
    note: 'now-datetime is not in the public seismic packages — usage shown for instance-hosted pages.',
    code: `<DateTime label="Due date" name="due" onValueSet={({ name, value }) => …} />`,
  },
  {
    id: 'html-editor', title: 'HtmlEditor', tag: 'now-record-html-editor',
    note: 'The workspace rich-text editor (TinyMCE). No public package ships it, so it exists only where a workspace loads it. `value` sets the content but typing is not echoed back into it: read changes from the handlers.',
    code: `<HtmlEditor label="Work notes" name="work_notes"
  toolbar={['bold italic | bullist numlist | link unlink']}
  plugins="link lists autoresize placeholder"
  placeholder="Add a work note"
  onStagedValueChanged={({ value }) => …}  // every keystroke
  onValueChanged={({ value }) => …} />     // once committed, on blur`,
  },
];

// ─────────────────────────── Display ───────────────────────────

const display: Demo[] = [
  {
    id: 'icon', title: 'Icon', tag: 'now-icon', hasEvents: false,
    code: `<Icon icon="check-circle-fill" size="lg" />
<Icon icon="alert-triangle-fill" size="lg" />
<Icon icon="gear-fill" size="lg" spin />`,
    render: () => (
      <>
        <Icon icon="check-circle-fill" size="lg" />
        <Icon icon="alert-triangle-fill" size="lg" />
        <Icon icon="gear-fill" size="lg" spin />
      </>
    ),
  },
  {
    id: 'badge', title: 'Badge', tag: 'now-badge', hasEvents: false,
    code: `<Badge value={12} color="critical" />
<Badge value={3} color="info" variant="secondary" />
<Badge value={99} color="positive" round />`,
    render: () => (
      <>
        <Badge value={12} color="critical" />
        <Badge value={3} color="info" variant="secondary" />
        <Badge value={99} color="positive" round />
      </>
    ),
  },
  {
    id: 'avatar', title: 'Avatar', tag: 'now-avatar',
    code: `<Avatar userName="Avery Chen" presence="available" size="lg"
  interaction="button" onClicked={(payload) => …} />`,
    render: (log) => (
      <>
        <Avatar userName="Avery Chen" presence="available" size="lg" interaction="button" onClicked={(p) => log('onClicked', p)} />
        <Avatar userName="Ada Lovelace" presence="busy" size="md" />
        <Avatar userName="Grace Hopper" presence="away" size="sm" />
      </>
    ),
  },
  {
    id: 'heading', title: 'Heading', tag: 'now-heading', hasEvents: false,
    code: `<Heading label="Primary header" level="2" variant="header-primary" />
<Heading label="Secondary title" level="3" variant="title-secondary" />`,
    render: () => (
      <div class="fill">
        <Heading label="Primary header" level="2" variant="header-primary" />
        <Heading label="Secondary title" level="3" variant="title-secondary" />
      </div>
    ),
  },
  {
    id: 'highlighted-value', title: 'HighlightedValue', tag: 'now-highlighted-value', hasEvents: false,
    code: `<HighlightedValue label="Critical" color="critical" icon="circle-fill" />
<HighlightedValue label="Open" color="positive" variant="secondary" />`,
    render: () => (
      <>
        <HighlightedValue label="Critical" color="critical" icon="circle-fill" />
        <HighlightedValue label="Open" color="positive" variant="secondary" />
      </>
    ),
  },
  {
    id: 'label-value', title: 'LabelValue / LabelValueStacked', tag: 'now-label-value(-stacked)', hasEvents: false,
    code: `<LabelValue label="Number" value="INC0010023" />

<LabelValueStacked layout="vertical" items={[
  { label: 'Number', value: 'INC0010023' },
  { label: 'State', value: 'In Progress' },
]} />`,
    note: 'LabelValue renders now-label-value-inline — HDS has no bare now-label-value element.',
    render: () => (
      <>
        <LabelValue label="Number" value="INC0010023" />
        <LabelValueStacked layout="vertical" items={[
          { label: 'Number', value: 'INC0010023' },
          { label: 'State', value: 'In Progress' },
        ]} />
      </>
    ),
  },
  {
    id: 'image', title: 'Image', tag: 'now-image', hasEvents: false,
    code: `<Image src="…" alt="Placeholder" width={280} height={140} fit="cover" />`,
    render: () => (
      <Image src="https://picsum.photos/seed/sn/280/140" alt="Placeholder" width={280} height={140} fit="cover" />
    ),
  },
  {
    id: 'illustration', title: 'Illustration', tag: 'now-illustration', hasEvents: false,
    note: 'illustration must be one of the bundled asset names (see IllustrationName).',
    code: `<Illustration illustration="no-search-results" size="md" alt="No results" />`,
    render: () => <Illustration illustration="no-search-results" size="md" alt="No results" />,
  },
  {
    id: 'rich-text', title: 'RichText', tag: 'now-rich-text', hasEvents: false,
    code: `<RichText html="<p>Supports <strong>safe</strong> HTML rendering.</p>" />`,
    render: () => <RichText html="<p>Supports <strong>safe</strong> HTML rendering.</p>" />,
  },
  {
    id: 'template-message', title: 'TemplateMessage', tag: 'now-template-message', hasEvents: false,
    code: `<TemplateMessage heading={{ label: 'No records found', level: '3' }}
  content="Adjust your filters and try again." illustration="no-search-results" />`,
    note: 'heading is a required object — a bare string throws inside the element.',
    render: () => (
      // The element fills its container and centres in it, so it needs one with a height.
      <div class="fill" style={{ height: '200px' }}>
        <TemplateMessage heading={{ label: 'No records found', level: '3' }}
          content="Adjust your filters and try again." illustration="no-search-results" />
      </div>
    ),
  },
  {
    id: 'card', title: 'Card (composite)', tag: 'now-card + sub-elements',
    code: `<Card size="md" interaction="click" onClicked={(payload) => …}>
  <CardHeader tagline={{ label: 'Incident', icon: 'alert-circle-outline' }}
    heading={{ label: 'Printer offline on floor 3' }}
    caption={{ label: 'Opened 2h ago' }} />
  <CardDivider />
  <CardFooter label={{ start: 'INC0010023', end: 'P2' }} split="equal" />
</Card>`,
    render: (log) => (
      <div style={{ width: '320px' }}>
        <Card size="md" interaction="click" onClicked={(p) => log('onClicked', p)}>
          <CardHeader tagline={{ label: 'Incident', icon: 'alert-circle-outline' }}
            heading={{ label: 'Printer offline on floor 3' }}
            caption={{ label: 'Opened 2h ago' }} />
          <CardDivider />
          <CardFooter label={{ start: 'INC0010023', end: 'P2' }} split="equal" />
        </Card>
      </div>
    ),
  },
  {
    id: 'stylized-text', title: 'StylizedText', tag: 'now-stylized-text',
    note: 'now-stylized-text is not in the public seismic packages — usage shown for instance-hosted pages.',
    code: `<StylizedText text="Approved" color="positive" />`,
  },
];

// ─────────────────────────── Feedback ───────────────────────────

const feedback: Demo[] = [
  {
    id: 'alert', title: 'Alert', tag: 'now-alert',
    code: `<Alert status="info" header="Heads up" content="Payload-first handlers everywhere."
  action={{ type: 'dismiss' }} onActionClicked={({ action }) => …} />`,
    render: (log) => (
      <div class="fill">
        <Alert status="info" header="Heads up" content="Payload-first handlers everywhere."
          action={{ type: 'dismiss' }} onActionClicked={(p) => log('onActionClicked', p)} />
        <Alert status="positive" content="Deployment finished." />
        <Alert status="critical" content="Instance unreachable." />
      </div>
    ),
  },
  {
    id: 'loader', title: 'Loader', tag: 'now-loader', hasEvents: false,
    code: `<Loader size="lg" label="Loading record" />`,
    render: () => <Loader size="lg" label="Loading record" />,
  },
  {
    id: 'progress-bar', title: 'ProgressBar', tag: 'now-progress-bar', hasEvents: false,
    code: `<ProgressBar label="Migration" value={64} max={100} pathType="initial" />`,
    note: 'The type allows the full HDS palette; the published seismic build only accepts initial | alert | error | inactive.',
    render: () => (
      <div style={{ width: '280px' }}>
        <ProgressBar label="Migration" value={64} max={100} pathType="initial" />
      </div>
    ),
  },
  {
    id: 'modal', title: 'Modal', tag: 'now-modal',
    code: `const [opened, setOpened] = createSignal(false);
<Modal opened={opened()} headerLabel="Confirm change" size="sm"
  content="Apply this change to the record?"
  footerActions={[
    { label: 'Cancel', variant: 'secondary' },
    { label: 'Apply', variant: 'primary' },
  ]}
  onFooterActionClicked={({ action }) => setOpened(false)}
  onOpenedSet={({ value }) => setOpened(value)} />`,
    render: (log) => <ModalDemo log={log} />,
  },
  {
    id: 'tooltip', title: 'Tooltip', tag: 'now-tooltip',
    note: 'Tooltips are usually driven via tooltipContent props on other components (see ButtonIconic).',
    code: `<ButtonIconic icon="info-circle-outline" tooltipContent="More info"
  configAria={{ 'aria-label': 'More info' }} />`,
    render: () => (
      <ButtonIconic icon="info-circle-outline" variant="tertiary" tooltipContent="More info"
        configAria={{ 'aria-label': 'More info' }} />
    ),
    hasEvents: false,
  },
];

// ─────────────────────────── Structure ───────────────────────────

const structure: Demo[] = [
  {
    id: 'tabs', title: 'Tabs', tag: 'now-tabs',
    code: `<Tabs items={[{ id: 'details', label: 'Details' }, { id: 'notes', label: 'Notes', count: 3 }]}
  selectedItem="details" onSelectedItemSet={({ value, item }) => …} />`,
    render: (log) => (
      <div class="fill">
        <Tabs items={[{ id: 'details', label: 'Details' }, { id: 'notes', label: 'Notes', count: 3 }, { id: 'related', label: 'Related' }]}
          selectedItem="details" onSelectedItemSet={(p) => log('onSelectedItemSet', p)} />
      </div>
    ),
  },
  {
    id: 'accordion', title: 'Accordion', tag: 'now-accordion + now-accordion-item',
    code: `<Accordion headingLevel="3">
  <AccordionItem header="Section one" expanded onExpandedSet={({ value }) => …}>
    …
  </AccordionItem>
  <AccordionItem header="Section two">…</AccordionItem>
</Accordion>`,
    render: (log) => (
      <div class="fill">
        <Accordion headingLevel="3">
          <AccordionItem header="Section one" expanded onExpandedSet={(p) => log('onExpandedSet', p)}>
            <p>First section content.</p>
          </AccordionItem>
          <AccordionItem header="Section two" onExpandedSet={(p) => log('onExpandedSet', p)}>
            <p>Second section content.</p>
          </AccordionItem>
        </Accordion>
      </div>
    ),
  },
  {
    id: 'breadcrumbs', title: 'Breadcrumbs', tag: 'now-breadcrumbs',
    code: `<Breadcrumbs
  items={[
    { label: 'Home', href: '#' },
    { label: 'Incidents', href: '#' },
    { label: 'INC0010023' },
  ]}
  onItemClicked={(item) => …} />`,
    render: (log) => (
      <Breadcrumbs items={[{ label: 'Home', href: '#breadcrumbs' }, { label: 'Incidents', href: '#breadcrumbs' }, { label: 'INC0010023' }]}
        onItemClicked={(p) => log('onItemClicked', p)} />
    ),
  },
  {
    id: 'collapse', title: 'Collapse', tag: 'now-collapse', hasEvents: false,
    code: `<Toggle label="Show details" onCheckedSet={({ value }) => setExpanded(value)} />
<Collapse expanded={expanded()}>…</Collapse>`,
    render: () => <CollapseDemo />,
  },
  {
    id: 'content-tree', title: 'ContentTree', tag: 'now-content-tree',
    code: `<ContentTree items={TREE} select="single"
  expandedItems={[['catalog'], ['catalog', 'hardware']]}
  selectedItems={[['catalog', 'hardware', 'laptops']]}
  onItemToggled={({ item }) => …} onSelectedItemsSet={({ value }) => …} />`,
    note: 'selectedItems/expandedItems take *paths* — an array of ids from the root to the item, not flat ids.',
    render: (log) => (
      <div style={{ width: '280px' }}>
        <ContentTree items={TREE} select="single"
          expandedItems={[['catalog'], ['catalog', 'hardware']]}
          selectedItems={[['catalog', 'hardware', 'laptops']]}
          onItemToggled={(p) => log('onItemToggled', p)}
          onSelectedItemsSet={(p) => log('onSelectedItemsSet', p)} />
      </div>
    ),
  },
];

function CollapseDemo() {
  const [expanded, setExpanded] = createSignal(false);
  return (
    <div class="fill">
      <Toggle label="Show details" onCheckedSet={(p) => setExpanded(p.value)} />
      <Collapse expanded={expanded()}>
        <p>Hidden details revealed by the toggle above.</p>
      </Collapse>
    </div>
  );
}

// ─────────────────────────── Record layer (instance required) ───────────────────────────

const record: Demo[] = [
  {
    id: 'record-provider', title: 'RecordProvider + useRecord', tag: 'sn-form-data-connected-react',
    note: 'The record layer talks to instance REST APIs through connected web components that ship on-instance only — it cannot run standalone. Host these on a ServiceNow UI Page (SDK 4+).',
    code: `<RecordProvider table="incident" sysId="abc123def456">
  <FormActionBar />
  <FormColumnLayout />
  <ActivityStream />
  <Attachments />
</RecordProvider>

// anywhere below the provider:
const record = useRecord();
record.form.state.isDirty;        // fine-grained reactive reads
record.form.state.formData.fields;`,
  },
  {
    id: 'record-list', title: 'RecordListConnected', tag: 'now-record-list-connected',
    note: 'Instance-connected — renders a live record list on a hosted UI Page.',
    code: `<RecordListConnected table="incident" query="active=true"
  onRowClicked={(payload) => navigateTo(payload)} />`,
  },
  {
    id: 'notifications', title: 'Notifications', tag: 'record context queue',
    note: 'Renders the record context notification queue as Alerts; needs a RecordProvider above it.',
    code: `<RecordProvider table="incident" sysId="…">
  <Notifications />
</RecordProvider>`,
  },
];

// ─────────────────────────── Sample data reference ───────────────────────────

const sampleData: Demo[] = [
  {
    id: 'sample-data', title: 'Sample data', tag: 'shared by the demos below', hasEvents: false,
    note: 'The snippets below refer to these four arrays. Every list-driven component on this page is populated from them.',
    code: `const CATEGORIES = [
  { id: 'hardware',   label: 'Hardware',       icon: 'laptop-outline' },
  { id: 'software',   label: 'Software',       icon: 'window-outline' },
  { id: 'network',    label: 'Network',        icon: 'globe-outline' },
  { id: 'access',     label: 'Access request', icon: 'key-outline' },
  { id: 'facilities', label: 'Facilities',     disabled: true },
];

const USERS = [
  { id: 'abel.tuter', label: 'Abel Tuter', sublabel: 'Service Desk' },
  { id: 'beth.anglin', label: 'Beth Anglin', sublabel: 'Network Operations' },
  { id: 'charlie.whitherspoon', label: 'Charlie Whitherspoon', sublabel: 'Field Services' },
  { id: 'don.goodliffe', label: 'Don Goodliffe', sublabel: 'Database Administration' },
];

const RECORD_ACTIONS = [
  { id: 'assign', label: 'Assign to me',              icon: 'user-outline' },
  { id: 'attach', label: 'Add attachment',            icon: 'document-outline' },
  { id: 'kb',     label: 'Attach knowledge article',  icon: 'book-outline' },
  { id: 'delete', label: 'Delete', icon: 'trash-outline', disabled: true },
];

const TREE = [
  { id: 'catalog', label: 'Service Catalog', icon: 'folder-outline', children: [
    { id: 'hardware', label: 'Hardware', children: [
      { id: 'laptops',  label: 'Laptops' },
      { id: 'monitors', label: 'Monitors' },
    ]},
    { id: 'software', label: 'Software', children: [
      { id: 'licenses', label: 'License requests' },
    ]},
  ]},
  { id: 'kb', label: 'Knowledge Base', icon: 'book-outline', children: [
    { id: 'kb-it', label: 'IT Support' },
  ]},
];`,
  },
];

export const categories: Category[] = [
  { title: 'Reference', demos: sampleData },
  { title: 'Actions', demos: actions },
  { title: 'Forms', demos: forms },
  { title: 'Display', demos: display },
  { title: 'Feedback', demos: feedback },
  { title: 'Structure', demos: structure },
  { title: 'Record layer', demos: record },
];
