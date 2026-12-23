/*
 * The live half of the /ui page: one entry per component, each with the code
 * a reader would write and the component itself running beside it.
 */
import { createMemo, createSignal, For } from 'solid-js';
import type { JSX } from '@solidjs/web';
import type { Category, Demo } from './demos';
import { Button, type ButtonSize, type ButtonVariant } from '../src/ui/Button';
import {
  Dialog,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '../src/ui/Dialog';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '../src/ui/Accordion';
import { Badge } from '../src/ui/Badge';
import { Card, CardBody, CardFooter, CardHeader, CardSubtitle, CardTitle } from '../src/ui/Card';
import { Heading } from '../src/ui/Heading';
import { Progress } from '../src/ui/Progress';
import { Separator } from '../src/ui/Separator';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../src/ui/Tabs';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '../src/ui/AlertDialog';
import { Avatar } from '../src/ui/Avatar';
import { HoverCard, HoverCardContent, HoverCardTrigger } from '../src/ui/HoverCard';
import { Popover, PopoverClose, PopoverContent, PopoverHeader, PopoverTrigger } from '../src/ui/Popover';
import { Tooltip, TooltipContent, TooltipTrigger } from '../src/ui/Tooltip';
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from '../src/ui/DropdownMenu';
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuTrigger } from '../src/ui/ContextMenu';
import { ScrollArea } from '../src/ui/ScrollArea';
import { Select, SelectContent, SelectTrigger, SelectValue } from '../src/ui/Select';
import { Slider } from '../src/ui/Slider';
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
  NavigationMenuViewport,
} from '../src/ui/NavigationMenu';
import { NotificationMessage, NotificationStack } from '../src/ui/NotificationMessage';
import { ReadOnlyValue } from '../src/ui/ReadOnlyValue';
import { Typeahead } from '../src/ui/Typeahead';
import { NowField } from '../src/ui/NowField';
import { NowForm, NowFormActions, NowFormProvider, useFormDirty } from '../src/ui/NowForm';
import { NowInstanceProvider } from '../src/ui/unstyled/NowInstanceProvider';
import { NowList, type NowListColumn, type NowListSort } from '../src/ui/NowList';
// The view both of the list's modes draw. Used directly here to show how a
// table's list looks (paging, sorting, loading) without an instance to ask.
import { ListView } from '../src/ui/unstyled/list/ListView';
import { EditColumnsDialog } from '../src/ui/unstyled/list/ColumnsDialog';
import { Checkbox } from '../src/ui/Checkbox';
import { Field, Input } from '../src/ui/Input';
import { RadioGroup, RadioGroupItem } from '../src/ui/RadioGroup';
import { Switch } from '../src/ui/Switch';
import { Textarea } from '../src/ui/Textarea';
import { Toggle, ToggleGroup, ToggleGroupItem } from '../src/ui/Toggle';


type Log = (name: string, payload: unknown) => void;

/** A column of things, where a demo is not one row. */
const Stack = (props: { children: JSX.Element; width?: string }) => (
  <div class="stack" style={{ 'max-width': props.width ?? '460px' }}>
    {props.children}
  </div>
);
const Row = (props: { children: JSX.Element }) => <div class="row">{props.children}</div>;

function Star() {
  return (
    <svg width="15" height="15" viewBox="0 0 15 15" aria-hidden="true">
      <path d="M7.5 1l1.9 4.2 4.6.5-3.4 3.1.9 4.5-4-2.3-4 2.3.9-4.5L1 5.7l4.6-.5z" fill="currentColor" />
    </svg>
  );
}

const PRIORITIES = [
  { value: '1', label: '1 - Critical' },
  { value: '2', label: '2 - High' },
  { value: '3', label: '3 - Moderate', disabled: true },
  { value: '4', label: '4 - Low' },
];
const PEOPLE = ['Abel Tuter', 'Beth Anglin', 'Charlie Whitherspoon', 'David Loo', 'Fred Luddy', 'Joe Employee'].map(
  (label, index) => ({ value: String(index), label }),
);
const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

const FORM_SCHEMA = {
  type: 'object' as const,
  required: ['short_description', 'state'],
  properties: {
    number: { type: 'string' as const, title: 'Number', readOnly: true },
    short_description: { type: 'string' as const, title: 'Short description', description: 'One line that says what is wrong' },
    state: {
      type: 'string' as const,
      title: 'State',
      oneOf: [
        { const: '1', title: 'New' },
        { const: '2', title: 'In progress' },
        { const: '6', title: 'Resolved' },
      ],
    },
    urgency: { type: 'string' as const, title: 'Urgency', enum: ['High', 'Medium', 'Low'] },
    opened_at: { type: 'string' as const, title: 'Opened', format: 'date-time' },
    reopen_count: { type: 'integer' as const, title: 'Reopen count', minimum: 0 },
    active: { type: 'boolean' as const, title: 'Active' },
    description: { type: 'string' as const, title: 'Description', maxLength: 4000 },
    close_notes: { type: 'string' as const, title: 'Resolution notes', maxLength: 4000 },
    contact: { type: 'string' as const, title: 'Contact email', format: 'email' },
  },
};
const formSection = (sysId: string, caption: string, rows: string[][][]) => ({
  sysId,
  caption,
  captionDisplay: caption,
  rows: rows.map((row) => row.map((fields) => ({ fields }))),
});
const FORM_UI = {
  fields: { urgency: { 'ui:widget': 'radio' }, number: { 'ui:readonly': true } },
  layout: {
    sections: [
      formSection('main', '', [[['number', 'state', 'active'], ['urgency', 'opened_at', 'reopen_count']], [['short_description', 'description']]]),
      formSection('resolution', 'Resolution', [[['close_notes']]]),
      formSection('contact', 'Contact', [[['contact']]]),
    ],
  },
};


const LIST_PRIORITY = [
  ['1', '1 - Critical', 'negative'],
  ['2', '2 - High', 'caution'],
  ['3', '3 - Moderate', 'accent'],
  ['4', '4 - Low', 'neutral'],
] as const;
const LIST_PEOPLE = ['Ada Lovelace', 'Grace Hopper', 'Alan Turing', 'Edsger Dijkstra', ''];
const LIST_WHAT = ['Printer on fire', 'Mouse is sticky', 'VPN drops every hour', 'Laptop will not wake', 'Password expired', 'Screen flickers'];
const LIST_ROWS = Array.from({ length: 137 }, (_, index) => {
  const priority = LIST_PRIORITY[(index * 7) % 4];
  const person = LIST_PEOPLE[(index * 3) % 5];
  const cell = (value: string, displayValue = value) => ({ value, displayValue });
  return {
    sysId: `row-${index}`,
    fields: {
      number: cell(`INC${String(1000 + index).padStart(7, '0')}`),
      short_description: cell(`${LIST_WHAT[index % 6]} (${index + 1})`),
      priority: cell(priority[0], priority[1]),
      assigned_to: person ? { ...cell(`user-${(index * 3) % 5}`, person), link: '#' } : cell(''),
      active: cell(index % 5 === 0 ? 'false' : 'true'),
      opened_at: cell(`2026-12-${String(1 + (index % 18)).padStart(2, '0')} 09:30:00`),
    },
  };
});
const LIST_COLUMNS: NowListColumn[] = [
  { field: 'number', label: 'Number', width: 130 },
  { field: 'short_description', label: 'Short description' },
  {
    field: 'priority',
    label: 'Priority',
    width: 150,
    render: (row) => (
      <Badge tone={LIST_PRIORITY.find((option) => option[0] === row.fields.priority.value)![2] as never}>
        {row.fields.priority.displayValue}
      </Badge>
    ),
  },
  { field: 'assigned_to', label: 'Assigned to', internalType: 'reference' },
  { field: 'active', label: 'Active', internalType: 'boolean', width: 110 },
  { field: 'opened_at', label: 'Opened', internalType: 'glide_date_time' },
];


// ─────────────────────────── Actions ───────────────────────────

const actions: Demo[] = [
  {
    id: 'button', title: 'Button', tag: 'ui/Button',
    note: 'Five variants and five sizes (`xs` to `xl`). An icon-only button needs an `aria-label`. Every other attribute goes to the `button` element.',
    code: `<Button variant="primary" onClick={save}>Save</Button>
<Button variant="secondary" startIcon={<Star />}>Favourite</Button>
<Button variant="tertiary" size="sm">Small</Button>
<Button variant="negative">Delete</Button>
<Button variant="bare">Bare</Button>
<Button variant="secondary" iconOnly aria-label="Favourite"><Star /></Button>
<Button disabled>Disabled</Button>`,
    render: (log) => (
      <>
        <Button variant="primary" onClick={() => log('onClick', 'Save')}>Save</Button>
        <Button variant="secondary" startIcon={<Star />} onClick={() => log('onClick', 'Favourite')}>Favourite</Button>
        <Button variant="tertiary" size="sm" onClick={() => log('onClick', 'Small')}>Small</Button>
        <Button variant="negative" onClick={() => log('onClick', 'Delete')}>Delete</Button>
        <Button variant="bare" onClick={() => log('onClick', 'Bare')}>Bare</Button>
        <Button variant="secondary" iconOnly aria-label="Favourite" onClick={() => log('onClick', 'icon')}><Star /></Button>
        <Button disabled>Disabled</Button>
      </>
    ),
  },
  {
    id: 'toggle', title: 'Toggle', tag: 'ui/Toggle',
    note: '`Toggle` is one pressed-or-not button. `ToggleGroup` holds a choice among several; give it `multiple` for more than one.',
    code: `<Toggle onChange={(pressed) => …}>Bold</Toggle>

<ToggleGroup defaultValue="left" onChange={(value) => …}>
  <ToggleGroupItem value="left">Left</ToggleGroupItem>
  <ToggleGroupItem value="center">Center</ToggleGroupItem>
  <ToggleGroupItem value="right">Right</ToggleGroupItem>
</ToggleGroup>`,
    render: (log) => (
      <>
        <Toggle onChange={(pressed) => log('Toggle onChange', pressed)}>Bold</Toggle>
        <ToggleGroup defaultValue="left" onChange={(value: unknown) => log('ToggleGroup onChange', value)}>
          <ToggleGroupItem value="left">Left</ToggleGroupItem>
          <ToggleGroupItem value="center">Center</ToggleGroupItem>
          <ToggleGroupItem value="right">Right</ToggleGroupItem>
        </ToggleGroup>
      </>
    ),
  },
  {
    id: 'dropdown-menu', title: 'DropdownMenu', tag: 'ui/DropdownMenu',
    note: 'Items, checkbox and radio items, labelled groups and submenus. `as={Button}` makes the trigger a styled button.',
    code: `<DropdownMenu>
  <DropdownMenuTrigger as={Button} variant="secondary">Actions</DropdownMenuTrigger>
  <DropdownMenuContent>
    <DropdownMenuGroup>
      <DropdownMenuLabel>Record</DropdownMenuLabel>
      <DropdownMenuItem shortcut="⌘S" onSelect={save}>Save</DropdownMenuItem>
      <DropdownMenuItem disabled>Duplicate</DropdownMenuItem>
      <DropdownMenuItem variant="negative" onSelect={remove}>Delete</DropdownMenuItem>
    </DropdownMenuGroup>
    <DropdownMenuSeparator />
    <DropdownMenuCheckboxItem checked={watching()} onChange={setWatching}>Watch</DropdownMenuCheckboxItem>
    <DropdownMenuRadioGroup value={view()} onChange={setView}>
      <DropdownMenuRadioItem value="list">List</DropdownMenuRadioItem>
      <DropdownMenuRadioItem value="board">Board</DropdownMenuRadioItem>
    </DropdownMenuRadioGroup>
    <DropdownMenuSub>
      <DropdownMenuSubTrigger>Assign to</DropdownMenuSubTrigger>
      <DropdownMenuSubContent>
        <DropdownMenuItem>Me</DropdownMenuItem>
        <DropdownMenuItem>My group</DropdownMenuItem>
      </DropdownMenuSubContent>
    </DropdownMenuSub>
  </DropdownMenuContent>
</DropdownMenu>`,
    render: (log) => {
      const [watching, setWatching] = createSignal(true);
      const [view, setView] = createSignal('list');
      return (
        <DropdownMenu>
          <DropdownMenuTrigger as={Button} variant="secondary">Actions</DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuGroup>
              <DropdownMenuLabel>Record</DropdownMenuLabel>
              <DropdownMenuItem shortcut="⌘S" onSelect={() => log('onSelect', 'Save')}>Save</DropdownMenuItem>
              <DropdownMenuItem disabled>Duplicate</DropdownMenuItem>
              <DropdownMenuItem variant="negative" onSelect={() => log('onSelect', 'Delete')}>Delete</DropdownMenuItem>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuCheckboxItem
              checked={watching()}
              onChange={(checked: boolean) => {
                setWatching(checked);
                log('Watch onChange', checked);
              }}
            >
              Watch
            </DropdownMenuCheckboxItem>
            <DropdownMenuRadioGroup
              value={view()}
              onChange={(value: string) => {
                setView(value);
                log('View onChange', value);
              }}
            >
              <DropdownMenuRadioItem value="list">List</DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="board">Board</DropdownMenuRadioItem>
            </DropdownMenuRadioGroup>
            <DropdownMenuSub>
              <DropdownMenuSubTrigger>Assign to</DropdownMenuSubTrigger>
              <DropdownMenuSubContent>
                <DropdownMenuItem onSelect={() => log('onSelect', 'Assign to me')}>Me</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => log('onSelect', 'Assign to my group')}>My group</DropdownMenuItem>
              </DropdownMenuSubContent>
            </DropdownMenuSub>
          </DropdownMenuContent>
        </DropdownMenu>
      );
    },
  },
  {
    id: 'context-menu', title: 'ContextMenu', tag: 'ui/ContextMenu',
    note: 'The same menu parts, opened by a right-click or a long press on the trigger.',
    code: `<ContextMenu>
  <ContextMenuTrigger>Right-click me</ContextMenuTrigger>
  <ContextMenuContent>
    <ContextMenuItem onSelect={copyId}>Copy sys_id</ContextMenuItem>
    <ContextMenuItem onSelect={copyUrl}>Copy URL</ContextMenuItem>
  </ContextMenuContent>
</ContextMenu>`,
    render: (log) => (
      <ContextMenu>
        <ContextMenuTrigger style={{ padding: '12px 16px', border: '1px dashed currentColor', 'border-radius': '8px' }}>
          Right-click me
        </ContextMenuTrigger>
        <ContextMenuContent>
          <ContextMenuItem onSelect={() => log('onSelect', 'Copy sys_id')}>Copy sys_id</ContextMenuItem>
          <ContextMenuItem onSelect={() => log('onSelect', 'Copy URL')}>Copy URL</ContextMenuItem>
        </ContextMenuContent>
      </ContextMenu>
    ),
  },
];

// ─────────────────────────── Inputs ───────────────────────────

const inputs: Demo[] = [
  {
    id: 'input', title: 'Input and Field', tag: 'ui/Input',
    note: '`Input` is the `input` element with ServiceNow\'s styles, in four sizes. `Field` puts a label, a hint and an error around any control; `for` ties the label to it.',
    code: `<Field label="Short description" hint="One line" for="sd">
  <Input id="sd" placeholder="Type here" onInput={(e) => setText(e.currentTarget.value)} />
</Field>

<Field label="Caller" error="Caller is required" for="caller">
  <Input id="caller" invalid startIcon={<Star />} />
</Field>

<Input size="xs" /> <Input size="sm" /> <Input size="md" /> <Input size="lg" />`,
    render: (log) => (
      <Stack>
        <Field label="Short description" hint="One line" for="demo-sd">
          <Input id="demo-sd" placeholder="Type here" onInput={(event) => log('onInput', event.currentTarget.value)} />
        </Field>
        <Field label="Caller" error="Caller is required" for="demo-caller">
          <Input id="demo-caller" invalid startIcon={<Star />} />
        </Field>
        <Row>
          <For each={['xs', 'sm', 'md', 'lg'] as const}>
            {(size) => <Input size={size} placeholder={size} aria-label={`Size ${size}`} style={{ width: '90px' }} />}
          </For>
        </Row>
      </Stack>
    ),
  },
  {
    id: 'textarea', title: 'Textarea', tag: 'ui/Textarea',
    code: `<Textarea placeholder="Work notes" rows={3} onInput={(e) => setNotes(e.currentTarget.value)} />
<Textarea invalid />`,
    render: (log) => (
      <Stack>
        <Textarea placeholder="Work notes" rows={3} aria-label="Work notes" onInput={(event) => log('onInput', event.currentTarget.value)} />
        <Textarea invalid aria-label="Invalid" />
      </Stack>
    ),
  },
  {
    id: 'checkbox', title: 'Checkbox', tag: 'ui/Checkbox',
    note: '`checked` is `true`, `false` or `"indeterminate"`. Give it a `name` and it posts with a form.',
    code: `<Checkbox label="Notify me" onChange={(checked) => …} />
<Checkbox checked="indeterminate" label="Some" />
<Checkbox defaultChecked disabled label="Disabled" />
<Checkbox defaultChecked data-readonly label="Read-only" />`,
    render: (log) => (
      <>
        <Checkbox label="Notify me" onChange={(checked) => log('onChange', checked)} />
        <Checkbox checked="indeterminate" label="Some" />
        <Checkbox defaultChecked disabled label="Disabled" />
        <Checkbox defaultChecked data-readonly label="Read-only" />
      </>
    ),
  },
  {
    id: 'switch', title: 'Switch', tag: 'ui/Switch',
    code: `<Switch label="Active" onChange={(checked) => …} />
<Switch defaultChecked disabled label="Disabled" />`,
    render: (log) => (
      <>
        <Switch label="Active" onChange={(checked) => log('onChange', checked)} />
        <Switch defaultChecked disabled label="Disabled" />
      </>
    ),
  },
  {
    id: 'radio-group', title: 'RadioGroup', tag: 'ui/RadioGroup',
    code: `<RadioGroup defaultValue="2" orientation="horizontal" aria-label="Priority" onChange={(value) => …}>
  <RadioGroupItem value="1" label="Critical" />
  <RadioGroupItem value="2" label="High" />
  <RadioGroupItem value="3" label="Moderate" disabled />
  <RadioGroupItem value="4" label="Low" />
</RadioGroup>`,
    render: (log) => (
      <RadioGroup defaultValue="2" orientation="horizontal" aria-label="Priority" onChange={(value) => log('onChange', value)}>
        <RadioGroupItem value="1" label="Critical" />
        <RadioGroupItem value="2" label="High" />
        <RadioGroupItem value="3" label="Moderate" disabled />
        <RadioGroupItem value="4" label="Low" />
      </RadioGroup>
    ),
  },
  {
    id: 'select', title: 'Select', tag: 'ui/Select',
    note: 'The choices are `options`, not children. An entry with its own `options` is a labelled group. `onChange` receives the chosen option\'s `value`; choosing it again keeps it.',
    code: `<Select
  placeholder="Priority"
  options={[
    { value: '1', label: '1 - Critical' },
    { value: '2', label: '2 - High' },
    { value: '3', label: '3 - Moderate', disabled: true },
    { value: '4', label: '4 - Low' },
  ]}
  onChange={(value) => setPriority(value)}
>
  <SelectTrigger aria-label="Priority"><SelectValue /></SelectTrigger>
  <SelectContent />
</Select>

<Select
  placeholder="Category"
  options={[
    { value: 'none', label: 'None' },
    { label: 'Hardware', options: [{ value: 'laptop', label: 'Laptop' }, { value: 'phone', label: 'Phone' }] },
    { label: 'Software', options: [{ value: 'email', label: 'Email' }, { value: 'vpn', label: 'VPN' }] },
  ]}
>
  …
</Select>`,
    render: (log) => (
      <>
        <div style={{ width: '220px' }}>
          <Select placeholder="Priority" options={PRIORITIES} onChange={(option: unknown) => log('onChange', option)}>
            <SelectTrigger aria-label="Priority" style={{ width: '100%' }}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent />
          </Select>
        </div>
        <div style={{ width: '220px' }}>
          <Select
            placeholder="Category"
            options={[
              { value: 'none', label: 'None' },
              { label: 'Hardware', options: [{ value: 'laptop', label: 'Laptop' }, { value: 'phone', label: 'Phone' }] },
              { label: 'Software', options: [{ value: 'email', label: 'Email' }, { value: 'vpn', label: 'VPN' }] },
            ]}
            onChange={(option: unknown) => log('onChange', option)}
          >
            <SelectTrigger aria-label="Category" style={{ width: '100%' }}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent />
          </Select>
        </div>
      </>
    ),
  },
  {
    id: 'slider', title: 'Slider', tag: 'ui/Slider',
    note: 'The value is a list, one number per thumb. Two numbers make a range; name each thumb with `thumbLabels`.',
    code: `<Slider label="Volume" defaultValue={[40]} onChange={(values) => …} />
<Slider label="Range" defaultValue={[20, 80]} thumbLabels={['From', 'To']} />
<Slider defaultValue={[30]} disabled aria-label="Disabled" />`,
    render: (log) => (
      <Stack width="260px">
        <Slider label="Volume" defaultValue={[40]} onChange={(values: number[]) => log('onChange', values)} />
        <Slider label="Range" defaultValue={[20, 80]} thumbLabels={['From', 'To']} onChange={(values: number[]) => log('onChange', values)} />
        <Slider defaultValue={[30]} disabled aria-label="Disabled" />
      </Stack>
    ),
  },
  {
    id: 'typeahead', title: 'Typeahead', tag: 'ui/Typeahead',
    note: 'A search box over choices you supply. It holds no data of its own: `onSearch` tells you what was typed, and you pass back `options`, with `loading` or `error` while you fetch. Type "a" to try it.',
    code: `const [chosen, setChosen] = createSignal<Person | null>(null);
const [query, setQuery] = createSignal('');
const matches = createMemo(() => search(query()));

<Typeahead
  aria-label="Caller"
  valueLabel={chosen()?.label}
  selectedValue={chosen()?.value}
  options={matches()}
  onSearch={setQuery}
  onSelect={setChosen}
  onClear={() => setChosen(null)}
/>`,
    render: (log) => {
      const [chosen, setChosen] = createSignal<(typeof PEOPLE)[number] | null>(PEOPLE[0]);
      const [query, setQuery] = createSignal('');
      const matches = createMemo(() =>
        query() ? PEOPLE.filter((person) => person.label.toLowerCase().includes(query().toLowerCase())) : [],
      );
      return (
        <div style={{ width: '280px' }}>
          <Typeahead
            aria-label="Caller"
            valueLabel={chosen()?.label}
            selectedValue={chosen()?.value}
            options={matches()}
            onSearch={(text) => {
              setQuery(text);
              log('onSearch', text);
            }}
            onSelect={(option) => {
              setChosen(option);
              log('onSelect', option);
            }}
            onClear={() => {
              setChosen(null);
              log('onClear', null);
            }}
          />
        </div>
      );
    },
  },
];

// ─────────────────────────── Display ───────────────────────────

const display: Demo[] = [
  {
    id: 'heading', title: 'Heading', tag: 'ui/Heading', hasEvents: false,
    note: '`level` sets both the element (`h1` to `h6`) and its size.',
    code: `<Heading level={1}>Incident</Heading>
<Heading level={3}>Activity</Heading>`,
    render: () => (
      <Stack>
        <For each={[1, 2, 3, 4, 5, 6] as const}>{(level) => <Heading level={level}>Heading {level}</Heading>}</For>
      </Stack>
    ),
  },
  {
    id: 'badge', title: 'Badge', tag: 'ui/Badge', hasEvents: false,
    code: `<Badge tone="positive">Resolved</Badge>
<Badge tone="negative" size="md" dot>Critical</Badge>`,
    render: () => (
      <For each={['neutral', 'accent', 'positive', 'negative', 'caution', 'outline'] as const}>
        {(tone) => (
          <>
            <Badge tone={tone}>{tone}</Badge>
            <Badge tone={tone} size="md" dot>
              {tone} md
            </Badge>
          </>
        )}
      </For>
    ),
  },
  {
    id: 'avatar', title: 'Avatar', tag: 'ui/Avatar', hasEvents: false,
    note: 'The `fallback` shows if the image takes more than 200 ms, and stays if it fails.',
    code: `<Avatar fallback="AT" size="sm" />
<Avatar fallback="AT" />
<Avatar fallback="AT" size="lg" />
<Avatar src={user.photo} alt={user.name} fallback="AT" />`,
    render: () => (
      <>
        <Avatar fallback="AT" size="sm" />
        <Avatar fallback="AT" />
        <Avatar fallback="AT" size="lg" />
        <Avatar
          alt="Dot"
          fallback="D"
          src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='40' height='40'%3E%3Crect width='40' height='40' fill='%23086'/%3E%3C/svg%3E"
        />
      </>
    ),
  },
  {
    id: 'card', title: 'Card', tag: 'ui/Card', hasEvents: false,
    code: `<Card>
  <CardHeader>
    <CardTitle>INC0010001</CardTitle>
    <CardSubtitle>Network file shares access issue</CardSubtitle>
  </CardHeader>
  <CardBody>Opened by Abel Tuter, two hours ago.</CardBody>
  <CardFooter><Button size="sm">Open</Button></CardFooter>
</Card>

<Card raised interactive>…</Card>`,
    render: () => (
      <>
        <Card style={{ width: '320px' }}>
          <CardHeader>
            <CardTitle>INC0010001</CardTitle>
            <CardSubtitle>Network file shares access issue</CardSubtitle>
          </CardHeader>
          <CardBody>Opened by Abel Tuter, two hours ago.</CardBody>
          <CardFooter>
            <Button size="sm">Open</Button>
          </CardFooter>
        </Card>
        <Card raised interactive style={{ width: '220px' }}>
          <CardBody>Raised and interactive</CardBody>
        </Card>
      </>
    ),
  },
  {
    id: 'separator', title: 'Separator', tag: 'ui/Separator', hasEvents: false,
    code: `<Separator />
<Separator orientation="vertical" />`,
    render: () => (
      <Stack width="320px">
        <div>Above</div>
        <Separator />
        <div style={{ display: 'flex', height: '32px', gap: '12px', 'align-items': 'center' }}>
          left <Separator orientation="vertical" /> right
        </div>
      </Stack>
    ),
  },
  {
    id: 'progress', title: 'Progress', tag: 'ui/Progress', hasEvents: false,
    note: 'A `value` of `null` shows work of unknown length.',
    code: `<Progress value={percent()} aria-label="Upload" />
<Progress value={60} tone="positive" aria-label="Done" />
<Progress value={null} aria-label="Working" />`,
    render: () => {
      const [value, setValue] = createSignal(20);
      return (
        <Stack width="320px">
          <Progress value={value()} aria-label="Upload" />
          <Progress value={60} tone="positive" aria-label="Done" />
          <Progress value={null} aria-label="Working" />
          <div>
            <Button size="sm" variant="secondary" onClick={() => setValue((current) => (current >= 100 ? 0 : current + 20))}>
              Advance
            </Button>
          </div>
        </Stack>
      );
    },
  },
  {
    id: 'read-only-value', title: 'ReadOnlyValue', tag: 'ui/ReadOnlyValue', hasEvents: false,
    note: 'A value that is shown and can be selected and copied, and is not a control. `NowForm` draws its read-only fields with it.',
    code: `<ReadOnlyValue name="number" value="INC0000002" aria-label="Number" />`,
    render: () => (
      <div style={{ width: '280px' }}>
        <ReadOnlyValue name="number" value="INC0000002" aria-label="Number" />
      </div>
    ),
  },
  {
    id: 'scroll-area', title: 'ScrollArea', tag: 'ui/ScrollArea', hasEvents: false,
    note: 'A scrolling region with thin, themed scrollbars. Give it a height.',
    code: `<ScrollArea style={{ height: '120px', width: '180px' }}>
  <For each={rows}>{(row) => <div>Row {row}</div>}</For>
</ScrollArea>`,
    render: () => (
      <ScrollArea style={{ height: '120px', width: '180px', border: '1px solid #8884', 'border-radius': '8px' }}>
        <For each={Array.from({ length: 20 }, (_, index) => index + 1)}>
          {(row) => <div style={{ padding: '4px 12px' }}>Row {row}</div>}
        </For>
      </ScrollArea>
    ),
  },
  {
    id: 'notification-message', title: 'NotificationMessage', tag: 'ui/NotificationMessage',
    note: 'A message bar in three levels. With `onDismiss` it has a close button; `autoDismiss` calls it after that many milliseconds. `NotificationStack` lays several out: in the page, or floating at the top of the window with `placement="toast"`.',
    code: `<NotificationStack>
  <NotificationMessage heading="Saved" detail="INC0000002">
    The incident was updated.
  </NotificationMessage>
  <NotificationMessage level="caution" onDismiss={() => …}>
    Two fields were left empty.
  </NotificationMessage>
  <NotificationMessage level="negative" onDismiss={() => …}>
    The save failed.
  </NotificationMessage>
</NotificationStack>`,
    render: (log) => {
      const [shown, setShown] = createSignal(['caution', 'negative']);
      const dismiss = (level: string) => {
        setShown((current) => current.filter((entry) => entry !== level));
        log('onDismiss', level);
      };
      return (
        <Stack width="560px">
          <NotificationStack>
            <NotificationMessage heading="Saved" detail="INC0000002">
              The incident was updated.
            </NotificationMessage>
            <For each={shown()}>
              {(level) => (
                <NotificationMessage level={level as 'caution' | 'negative'} onDismiss={() => dismiss(level)}>
                  {level === 'caution' ? 'Two fields were left empty.' : 'The save failed.'}
                </NotificationMessage>
              )}
            </For>
          </NotificationStack>
          <div>
            <Button size="sm" variant="secondary" onClick={() => setShown(['caution', 'negative'])}>
              Show them again
            </Button>
          </div>
        </Stack>
      );
    },
  },
];

// ─────────────────────────── Navigation ───────────────────────────

const navigation: Demo[] = [
  {
    id: 'tabs', title: 'Tabs', tag: 'ui/Tabs',
    code: `<Tabs defaultValue="notes" onChange={(value) => …}>
  <TabsList aria-label="Record">
    <TabsTrigger value="notes">Notes</TabsTrigger>
    <TabsTrigger value="history">History</TabsTrigger>
    <TabsTrigger value="off" disabled>Disabled</TabsTrigger>
  </TabsList>
  <TabsContent value="notes">Notes panel</TabsContent>
  <TabsContent value="history">History panel</TabsContent>
</Tabs>`,
    render: (log) => (
      <Tabs class="fill" defaultValue="notes" onChange={(value: string) => log('onChange', value)}>
        <TabsList aria-label="Record">
          <TabsTrigger value="notes">Notes</TabsTrigger>
          <TabsTrigger value="history">History</TabsTrigger>
          <TabsTrigger value="off" disabled>
            Disabled
          </TabsTrigger>
        </TabsList>
        <TabsContent value="notes">Notes panel</TabsContent>
        <TabsContent value="history">History panel</TabsContent>
      </Tabs>
    ),
  },
  {
    id: 'accordion', title: 'Accordion', tag: 'ui/Accordion',
    note: 'One item open at a time unless `multiple`. `collapsible` lets the open one close.',
    code: `<Accordion collapsible defaultValue={['what']} onChange={(open) => …}>
  <AccordionItem value="what">
    <AccordionTrigger>What is this?</AccordionTrigger>
    <AccordionContent>ServiceNow's styles on Solid components.</AccordionContent>
  </AccordionItem>
  <AccordionItem value="animate">
    <AccordionTrigger>Does it animate?</AccordionTrigger>
    <AccordionContent>It opens and closes on its height.</AccordionContent>
  </AccordionItem>
</Accordion>`,
    render: (log) => (
      <Accordion class="fill" collapsible defaultValue={['what']} onChange={(open: string[]) => log('onChange', open)} style={{ 'max-width': '480px' }}>
        <AccordionItem value="what">
          <AccordionTrigger>What is this?</AccordionTrigger>
          <AccordionContent>ServiceNow's styles on Solid components.</AccordionContent>
        </AccordionItem>
        <AccordionItem value="animate">
          <AccordionTrigger>Does it animate?</AccordionTrigger>
          <AccordionContent>It opens and closes on its height.</AccordionContent>
        </AccordionItem>
      </Accordion>
    ),
  },
  {
    id: 'navigation-menu', title: 'NavigationMenu', tag: 'ui/NavigationMenu', hasEvents: false,
    note: 'A bar of links, some of which open a panel. Each panel opens under its own trigger. Add `NavigationMenuViewport` and they share one panel, which changes size as you move between them; the second bar here has one.',
    code: `<NavigationMenu aria-label="Main">
  <NavigationMenuList>
    <NavigationMenuItem>
      <NavigationMenuLink href="/home" active>Home</NavigationMenuLink>
    </NavigationMenuItem>
    <NavigationMenuItem>
      <NavigationMenuTrigger>Work</NavigationMenuTrigger>
      <NavigationMenuContent>
        <NavigationMenuLink href="/incidents">Incidents</NavigationMenuLink>
        <NavigationMenuLink href="/changes">Changes</NavigationMenuLink>
      </NavigationMenuContent>
    </NavigationMenuItem>
  </NavigationMenuList>
  <NavigationMenuViewport />   {/* optional: one shared panel */}
</NavigationMenu>`,
    render: () => (
      <div class="stack" style={{ 'padding-bottom': '130px' }}>
        <NavigationMenu aria-label="Main">
          <NavigationMenuList>
            <NavigationMenuItem>
              <NavigationMenuLink href="#navigation-menu" active>
                Home
              </NavigationMenuLink>
            </NavigationMenuItem>
            <NavigationMenuItem>
              <NavigationMenuTrigger>Work</NavigationMenuTrigger>
              <NavigationMenuContent>
                <div style={{ display: 'grid' }}>
                  <NavigationMenuLink href="#navigation-menu">Incidents</NavigationMenuLink>
                  <NavigationMenuLink href="#navigation-menu">Changes</NavigationMenuLink>
                </div>
              </NavigationMenuContent>
            </NavigationMenuItem>
            <NavigationMenuItem>
              <NavigationMenuTrigger>Admin</NavigationMenuTrigger>
              <NavigationMenuContent>
                <NavigationMenuLink href="#navigation-menu">Properties</NavigationMenuLink>
              </NavigationMenuContent>
            </NavigationMenuItem>
          </NavigationMenuList>
        </NavigationMenu>
        <NavigationMenu aria-label="With a shared panel">
          <NavigationMenuList>
            <NavigationMenuItem>
              <NavigationMenuTrigger>Work</NavigationMenuTrigger>
              <NavigationMenuContent>
                <div style={{ display: 'grid', width: '220px' }}>
                  <NavigationMenuLink href="#navigation-menu">Incidents</NavigationMenuLink>
                  <NavigationMenuLink href="#navigation-menu">Changes</NavigationMenuLink>
                  <NavigationMenuLink href="#navigation-menu">Problems</NavigationMenuLink>
                </div>
              </NavigationMenuContent>
            </NavigationMenuItem>
            <NavigationMenuItem>
              <NavigationMenuTrigger>Admin</NavigationMenuTrigger>
              <NavigationMenuContent>
                <div style={{ width: '140px' }}>
                  <NavigationMenuLink href="#navigation-menu">Properties</NavigationMenuLink>
                </div>
              </NavigationMenuContent>
            </NavigationMenuItem>
          </NavigationMenuList>
          <NavigationMenuViewport />
        </NavigationMenu>
      </div>
    ),
  },
];

// ─────────────────────────── Overlays ───────────────────────────

const overlays: Demo[] = [
  {
    id: 'dialog', title: 'Dialog', tag: 'ui/Dialog',
    note: 'A modal dialog in four sizes, or a sheet docked to the side with `placement="end"`. Uncontrolled as here, or controlled with `open` and `onOpenChange`. Focus moves in when it opens and returns to the trigger when it closes.',
    code: `<Dialog onOpenChange={(open) => …}>
  <DialogTrigger as={Button}>Open dialog</DialogTrigger>
  <DialogContent>
    <DialogHeader>
      <DialogTitle>Reassign the incident?</DialogTitle>
      <DialogDescription>INC0010001 moves to the Network group.</DialogDescription>
    </DialogHeader>
    <DialogBody>Its watch list stays as it is.</DialogBody>
    <DialogFooter>
      <DialogClose as={Button} variant="secondary">Cancel</DialogClose>
      <DialogClose as={Button} onClick={reassign}>Reassign</DialogClose>
    </DialogFooter>
  </DialogContent>
</Dialog>

<Dialog>
  <DialogTrigger as={Button} variant="secondary">Open side sheet</DialogTrigger>
  <DialogContent placement="end" size="sm">…</DialogContent>
</Dialog>`,
    render: (log) => (
      <>
        <Dialog onOpenChange={(open) => log('onOpenChange', open)}>
          <DialogTrigger as={Button}>Open dialog</DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Reassign the incident?</DialogTitle>
              <DialogDescription>INC0010001 moves to the Network group.</DialogDescription>
            </DialogHeader>
            <DialogBody>
              <p>Its watch list stays as it is.</p>
            </DialogBody>
            <DialogFooter>
              <DialogClose as={Button} variant="secondary">
                Cancel
              </DialogClose>
              <DialogClose as={Button} onClick={() => log('onClick', 'Reassign')}>
                Reassign
              </DialogClose>
            </DialogFooter>
          </DialogContent>
        </Dialog>
        <Dialog onOpenChange={(open) => log('onOpenChange (sheet)', open)}>
          <DialogTrigger as={Button} variant="secondary">
            Open side sheet
          </DialogTrigger>
          <DialogContent placement="end" size="sm">
            <DialogHeader>
              <DialogTitle>Details</DialogTitle>
              <DialogDescription>A sheet docked at the inline end.</DialogDescription>
            </DialogHeader>
          </DialogContent>
        </Dialog>
      </>
    ),
  },
  {
    id: 'alert-dialog', title: 'AlertDialog', tag: 'ui/AlertDialog',
    note: 'A dialog that wants an answer: a click outside does not close it.',
    code: `<AlertDialog>
  <AlertDialogTrigger as={Button} variant="negative">Delete</AlertDialogTrigger>
  <AlertDialogContent>
    <AlertDialogHeader>
      <AlertDialogTitle>Delete the record?</AlertDialogTitle>
      <AlertDialogDescription>This can't be undone.</AlertDialogDescription>
    </AlertDialogHeader>
    <AlertDialogFooter>
      <AlertDialogCancel as={Button} variant="secondary">Cancel</AlertDialogCancel>
      <AlertDialogAction as={Button} variant="negative" onClick={remove}>Delete</AlertDialogAction>
    </AlertDialogFooter>
  </AlertDialogContent>
</AlertDialog>`,
    render: (log) => (
      <AlertDialog>
        <AlertDialogTrigger as={Button} variant="negative">
          Delete
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete the record?</AlertDialogTitle>
            <AlertDialogDescription>This can't be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel as={Button} variant="secondary" onClick={() => log('onClick', 'Cancel')}>
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction as={Button} variant="negative" onClick={() => log('onClick', 'Delete')}>
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    ),
  },
  {
    id: 'popover', title: 'Popover', tag: 'ui/Popover',
    note: 'Content anchored to its trigger. `placement` on the root says which side.',
    code: `<Popover placement="bottom-start" onOpenChange={(open) => …}>
  <PopoverTrigger as={Button} variant="secondary">Filters</PopoverTrigger>
  <PopoverContent>
    <PopoverHeader>Filters</PopoverHeader>
    <p>Narrow the list.</p>
    <PopoverClose as={Button} size="sm">Done</PopoverClose>
  </PopoverContent>
</Popover>`,
    render: (log) => (
      <Popover placement="bottom-start" onOpenChange={(open) => log('onOpenChange', open)}>
        <PopoverTrigger as={Button} variant="secondary">
          Filters
        </PopoverTrigger>
        <PopoverContent style={{ width: '240px' }}>
          <PopoverHeader>Filters</PopoverHeader>
          <p style={{ margin: '8px 12px' }}>Narrow the list.</p>
          <PopoverClose as={Button} size="sm" style={{ margin: '0 12px 12px' }}>
            Done
          </PopoverClose>
        </PopoverContent>
      </Popover>
    ),
  },
  {
    id: 'tooltip', title: 'Tooltip', tag: 'ui/Tooltip', hasEvents: false,
    note: 'Shown on hover and on keyboard focus. There is no provider to add.',
    code: `<Tooltip>
  <TooltipTrigger as={Button} variant="secondary">Hover me</TooltipTrigger>
  <TooltipContent>Saves the record</TooltipContent>
</Tooltip>`,
    render: () => (
      <Tooltip>
        <TooltipTrigger as={Button} variant="secondary">
          Hover me
        </TooltipTrigger>
        <TooltipContent>Saves the record</TooltipContent>
      </Tooltip>
    ),
  },
  {
    id: 'hover-card', title: 'HoverCard', tag: 'ui/HoverCard', hasEvents: false,
    note: 'A preview shown when a link is hovered. Keep what matters reachable some other way: it does not open on touch.',
    code: `<HoverCard>
  <HoverCardTrigger href={userUrl}>Abel Tuter</HoverCardTrigger>
  <HoverCardContent>Service desk, building 4</HoverCardContent>
</HoverCard>`,
    render: () => (
      <HoverCard>
        <HoverCardTrigger href="#hover-card">Abel Tuter</HoverCardTrigger>
        <HoverCardContent style={{ padding: '12px' }}>Service desk, building 4</HoverCardContent>
      </HoverCard>
    ),
  },
];

// ─────────────────────────── Records ───────────────────────────

function DirtyNote() {
  const dirty = useFormDirty();
  return <span>{dirty()?.isDirty ? `Unsaved: ${dirty()!.dirtyFields.join(', ')}` : 'No unsaved changes'}</span>;
}

function FormPreview(props: { log: Log }) {
  const [mode, setMode] = createSignal<'edit' | 'readonly' | 'display'>('edit');
  return (
    <div class="fill" style={{ 'min-width': '0' }}>
      <div style={{ display: 'flex', gap: '8px', 'margin-bottom': '12px' }}>
        <For each={['edit', 'readonly', 'display'] as const}>
          {(option) => (
            <Button size="sm" variant={mode() === option ? 'primary' : 'secondary'} onClick={() => setMode(option)}>
              {option}
            </Button>
          )}
        </For>
      </div>
      <NowFormProvider>
        <div style={{ display: 'flex', 'align-items': 'center', gap: '12px', 'margin-bottom': '12px' }}>
          <DirtyNote />
          <NowFormActions />
        </div>
        <NowForm
          schema={FORM_SCHEMA}
          ui={FORM_UI as never}
          mode={mode()}
          defaultData={{ number: 'INC0000002', short_description: 'Printer on fire', state: '2', urgency: 'Medium', opened_at: '2026-12-18 09:30:15', reopen_count: 1, active: true }}
          actions={{
            submit: {
              onSubmit: async (event: unknown) => {
                await wait(800);
                props.log('onSubmit', event);
              },
            },
            cancel: { onCancel: () => props.log('onCancel', null) },
            custom: [
              {
                name: 'escalate',
                label: 'Escalate',
                confirm: { title: 'Escalate this incident', description: 'The duty manager is paged.', confirmLabel: 'Escalate' },
                onClick: async (ctx) => {
                  await wait(600);
                  ctx.addMessages([{ level: 'caution', text: 'Escalated to the duty manager' }]);
                  props.log('escalate', null);
                },
              },
            ],
          }}
        >
          <NowField name="short_description" validate={({ value }) => (String(value ?? '').length < 5 ? 'Say a little more' : null)} />
        </NowForm>
      </NowFormProvider>
    </div>
  );
}

/** What a table's list does on the instance, done here on a timer over sample rows. */
function TableListPreview() {
  const [sort, setSort] = createSignal<NowListSort | null>(null);
  const [offset, setOffset] = createSignal(0);
  const [pageSize, setPageSize] = createSignal(10);
  const [loading, setLoading] = createSignal(false);
  let timer: ReturnType<typeof setTimeout> | undefined;
  const ask = () => {
    setLoading(true);
    clearTimeout(timer);
    return new Promise<void>((resolve) => {
      timer = setTimeout(() => {
        setLoading(false);
        resolve();
      }, 900);
    });
  };
  const sorted = createMemo(() => {
    const by = sort();
    if (!by) return LIST_ROWS;
    const sign = by.dir === 'asc' ? 1 : -1;
    return [...LIST_ROWS].sort(
      (a, b) => sign * a.fields[by.field as 'number'].displayValue.localeCompare(b.fields[by.field as 'number'].displayValue),
    );
  });
  const pageRows = createMemo(() => sorted().slice(offset(), offset() + pageSize()));
  const [columns, setColumns] = createSignal(LIST_COLUMNS);
  const [columnsOpen, setColumnsOpen] = createSignal(false);
  // An instance that knows the table's fields, and nothing else.
  const fields = [
    ...LIST_COLUMNS.map((column) => [column.field, column.label as string]),
    ['state', 'State'],
    ['category', 'Category'],
    ['caller_id', 'Caller'],
    ['sys_updated_on', 'Updated'],
  ];
  const fieldsOnly = {
    httpClient: {
      request: async () => {
        await wait(500);
        return {
          status: 200,
          data: { data: { GlideLayout_Query: { fieldNameListDataRetriever: { fieldGlideList: [{ fieldNameData: fields.map(([value, displayValue]) => ({ value, displayValue })) }] } } } },
        };
      },
    },
  };
  return (
    <div class="fill" style={{ 'min-width': '0' }}>
      <ListView
        records={pageRows()}
        columns={columns()}
        onEditColumns={() => setColumnsOpen(true)}
        caption="Incidents"
        keepFilterRowMounted
        hideFilter
        sort={sort()}
        onSort={(field) => {
          setSort((current) => ({ field, dir: current?.field === field && current.dir === 'asc' ? 'desc' : 'asc' }));
          setOffset(0);
          void ask();
        }}
        loading={loading()}
        onRefresh={ask}
        pagination={{
          get offset() {
            return offset();
          },
          get pageSize() {
            return pageSize();
          },
          get pageStep() {
            return pageSize();
          },
          get count() {
            return pageRows().length;
          },
          total: LIST_ROWS.length,
          pageSizeOptions: [10, 20, 50],
          grouped: false,
          goToPage: (index) => {
            setOffset(index * pageSize());
            void ask();
          },
          onPageSize: (size) => {
            setPageSize(size);
            setOffset(0);
            void ask();
          },
        }}
      />
      <NowInstanceProvider instance={fieldsOnly as never}>
        <EditColumnsDialog
          open={columnsOpen()}
          onOpenChange={setColumnsOpen}
          table="incident"
          currentColumns={columns()}
          onSave={async (chosen) => {
            await wait(600);
            setColumns(chosen.map((field) => LIST_COLUMNS.find((column) => column.field === field) ?? { field, label: fields.find(([name]) => name === field)?.[1] }));
            setColumnsOpen(false);
          }}
        />
      </NowInstanceProvider>
    </div>
  );
}

const records: Demo[] = [
  {
    id: 'now-form', title: 'NowForm (a record)', tag: 'ui/NowForm',
    note: 'Give it a `table` and a `sysId` and it is the record\'s form: the instance\'s layout, labels, choices, mandatory and read-only rules, reference lookups, and Save, Delete and the table\'s UI actions. `sysId="-1"` is a new record, and `onCreated` gives you its id once saved. `actions.onSuccess` and `actions.onError` follow each save or delete; call `preventDefault()` on the event to show your own message in place of the form\'s. It needs an instance, so there is no live demo here; the next entry draws the same form from a schema.',
    code: `import { NowForm } from '@semaphore-partners/sn-solid-components/ui/NowForm';

<NowForm
  table="incident"
  sysId={props.sysId}
  view="workspace"
  onCreated={(sysId) => navigate(sysId)}
  actions={{
    onSuccess: (event) => track(event.operation),
    onError: (event) => report(event.operation, event.error),
  }}
/>`,
  },
  {
    id: 'now-form-schema', title: 'NowForm (a schema)', tag: 'ui/NowForm',
    note: 'The same form over a JSON Schema and data of your own, with no instance. `mode` switches between editing, read-only controls and plain text. `actions` supplies what Save, Cancel and your own buttons do; a custom action can ask for confirmation first. Change a field to see the unsaved-changes note.',
    code: `<NowForm
  schema={{
    type: 'object',
    required: ['short_description', 'state'],
    properties: {
      number: { type: 'string', title: 'Number', readOnly: true },
      short_description: { type: 'string', title: 'Short description' },
      state: { type: 'string', title: 'State', oneOf: [{ const: '1', title: 'New' }, { const: '2', title: 'In progress' }] },
      urgency: { type: 'string', title: 'Urgency', enum: ['High', 'Medium', 'Low'] },
      opened_at: { type: 'string', title: 'Opened', format: 'date-time' },
      active: { type: 'boolean', title: 'Active' },
    },
  }}
  ui={{ fields: { urgency: { 'ui:widget': 'radio' } } }}
  mode={mode()}
  defaultData={{ number: 'INC0000002', short_description: 'Printer on fire', state: '2' }}
  actions={{
    submit: { onSubmit: (event) => save(event.data) },
    cancel: { onCancel: close },
    custom: [{
      name: 'escalate',
      label: 'Escalate',
      confirm: { title: 'Escalate this incident', confirmLabel: 'Escalate' },
      onClick: async (ctx) => {
        await page(dutyManager);
        ctx.addMessages([{ level: 'caution', text: 'Escalated to the duty manager' }]);
      },
    }],
  }}
/>`,
    render: (log) => <FormPreview log={log} />,
  },
  {
    id: 'now-field', title: 'NowField', tag: 'ui/NowField',
    note: 'A child of `NowForm` that changes one field and leaves the rest to the layout: a label or placeholder, a check of your own with `validate`, or a control of your own with `render`. It draws nothing itself; the field stays where the layout puts it. The form above uses one: clear most of the short description and save.',
    code: `<NowForm table="incident" sysId={sysId}>
  <NowField
    name="short_description"
    validate={({ value }) => (String(value ?? '').length < 5 ? 'Say a little more' : null)}
  />
  <NowField name="description" label="What happened" rows={8} />
  <NowField
    name="priority"
    render={(field) => <PriorityPicker value={field.value} onChange={field.setValue} errors={field.errors} />}
  />
</NowForm>`,
  },
  {
    id: 'now-form-provider', title: 'NowFormProvider and NowFormActions', tag: 'ui/NowForm',
    note: 'Put a form inside `NowFormProvider` and anything else inside it can reach the form: `NowFormActions` draws its buttons somewhere else, such as a page header, and `useFormDirty` and `useFormActions` read its state. Both return accessors. The form above has its buttons drawn twice this way.',
    code: `function Unsaved() {
  const dirty = useFormDirty();
  return <Show when={dirty()?.isDirty}>Unsaved changes</Show>;
}

<NowFormProvider>
  <header>
    <Unsaved />
    <NowFormActions actionOverrides={{ save: { label: 'Save and close' } }} />
  </header>
  <NowForm table="incident" sysId={sysId} />
</NowFormProvider>`,
  },
  {
    id: 'now-list', title: 'NowList (a table)', tag: 'ui/NowList',
    note: 'Give it a `table` and it is that table\'s list: the columns of the user\'s list layout, sorting, paging, a filter row, grouping, and a column picker that saves the user\'s choice. It needs an instance. The preview below is the same view, driven by sample rows and a pretend instance that takes 0.9 seconds: sort a column, turn a page, and choose columns with the Edit columns button.',
    code: `import { NowList } from '@semaphore-partners/sn-solid-components/ui/NowList';

<NowList
  table="incident"
  query="active=true"
  defaultSort={{ field: 'opened_at', dir: 'desc' }}
  defaultLimit={20}
  caption="Open incidents"
  onRowClick={(row) => open(row.sysId)}
  onError={(event) => report(event.error)}
/>`,
    render: () => <TableListPreview />,
    hasEvents: false,
  },
  {
    id: 'now-list-records', title: 'NowList (your records)', tag: 'ui/NowList',
    note: 'Give it `records` and it draws those, filtering and grouping them in the page. `columns` is optional: without it the columns are the fields the records have. A column\'s `render` draws its cell, as Priority does here.',
    code: `const columns: NowListColumn[] = [
  { field: 'number', label: 'Number', width: 130 },
  { field: 'short_description', label: 'Short description' },
  {
    field: 'priority',
    label: 'Priority',
    render: (row) => <Badge tone={toneOf(row)}>{row.fields.priority.displayValue}</Badge>,
  },
  { field: 'assigned_to', label: 'Assigned to', internalType: 'reference' },
  { field: 'active', label: 'Active', internalType: 'boolean' },
];

<NowList
  records={rows}   // { sysId, fields: { number: { value, displayValue }, … } }
  columns={columns}
  caption="Incidents"
  onRowClick={(row) => open(row.sysId)}
/>`,
    render: (log) => (
      <div class="fill" style={{ 'min-width': '0' }}>
        <NowList
          records={LIST_ROWS.slice(0, 25)}
          columns={LIST_COLUMNS}
          caption="Incidents"
          onRowClick={(row) => log('onRowClick', row.fields.number.displayValue)}
        />
      </div>
    ),
  },
  {
    id: 'record-states', title: 'Loading and failure', tag: 'ui/NowList', hasEvents: false,
    note: 'What a list and a form show while the first load is out, and when it fails. Here one pretend instance never answers and another always refuses. `errorMessage` replaces the failure text; `onError` receives the failure, and `preventDefault()` on it keeps the component from showing its own.',
    code: `<NowList table="incident" defaultLimit={5} />          {/* an outline of five rows until the first page arrives */}
<NowForm table="incident" sysId={sysId} />              {/* an outline of fields */}

<NowList
  table="incident"
  errorMessage="Incidents are unavailable right now."
  onError={(event) => report(event.table, event.error)}
/>`,
    render: () => (
      <div class="fill" style={{ 'min-width': '0', display: 'grid', gap: '16px' }}>
        <NowInstanceProvider instance={{ httpClient: { request: () => new Promise(() => {}) } } as never}>
          <NowList table="incident" caption="Never answers" defaultLimit={5} />
          <NowForm table="incident" sysId="never-loads" />
        </NowInstanceProvider>
        <NowInstanceProvider instance={{ httpClient: { request: () => Promise.reject(new Error('offline')) } } as never}>
          <NowList
            table="incident"
            caption="Always fails"
            errorMessage="Incidents are unavailable right now."
            onError={() => {}}
          />
        </NowInstanceProvider>
      </div>
    ),
  },
  {
    id: 'now-instance-provider', title: 'NowInstanceProvider', tag: 'ui/unstyled',
    note: 'Says which instance the forms, lists and data primitives inside it talk to. It adds no element and has no styles, so it comes from the barrels only. Not needed on a page the instance serves. See "Connect to an instance" in the guide.',
    code: `import { NowInstanceProvider } from '@semaphore-partners/sn-solid-components/ui/unstyled';

<NowInstanceProvider
  instance={{
    baseUrl: 'https://acme.service-now.com',
    getAuthHeaders: () => ({ Authorization: 'Bearer ' + token() }),
  }}
>
  <NowList table="incident" />
</NowInstanceProvider>`,
  },
  {
    id: 'create-glide-form', title: 'createGlideForm', tag: 'ui/createGlideForm',
    note: 'One record\'s form as data: its schema, layout, values and display values, for a screen you draw yourself. It returns the async read, so it waits under `Loading`, fails into `Errored`, and takes `refresh` and `isPending`.',
    code: `const form = createGlideForm(() => ({ table: 'incident', sysId: props.sysId }));

<Loading fallback="Loading…">
  <h1>{form().data.short_description}</h1>
  <p>{form().displayValues.assigned_to}</p>
</Loading>`,
  },
  {
    id: 'create-glide-list', title: 'createGlideList', tag: 'ui/createGlideList',
    note: 'One page of a table\'s list as data: rows, the layout\'s columns, the total and the order applied. After the first page, a change to the request moves your controls at once and the rows follow. A query business rule filters rows on the instance with nothing in the answer to say so: the total is what this user may see.',
    code: `const [offset, setOffset] = createSignal(0);
const list = createGlideList(() => ({ table: 'incident', query: 'active=true', limit: 20, offset: offset() }));

<Loading fallback="Loading…">
  <ul class={{ stale: isPending(() => list()) }}>
    <For each={list().records}>{(record) => <li>{record.fields.number.displayValue}</li>}</For>
  </ul>
  <button onClick={() => setOffset(offset() + 20)}>Next</button>
</Loading>`,
  },
  {
    id: 'create-glide-submit', title: 'createGlideSubmit', tag: 'ui/createGlideSubmit',
    note: 'Saves a record with no form on the page: an insert with no `sysId`, an update with one. The request is read when `submit` is called. `submit` resolves with what the instance stored and any fields it refused, and rejects with the failure after putting it in `error()`.',
    code: `const save = createGlideSubmit(() => ({ table: 'incident', sysId: props.sysId }));

<button disabled={save.status() === 'saving'} onClick={() => save.submit({ state: '6' })}>
  Resolve
</button>
<Show when={save.error()}>{(error) => <p role="alert">{error().message}</p>}</Show>`,
  },
  {
    id: 'create-glide-delete', title: 'createGlideDelete', tag: 'ui/createGlideDelete',
    note: 'Deletes a record. `remove` resolves with the messages the instance sent, and rejects with the failure after putting it in `error()`.',
    code: `const record = createGlideDelete(() => ({ table: 'incident', sysId: props.sysId }));

<button disabled={record.status() === 'deleting'} onClick={() => record.remove().then(props.onDeleted)}>
  Delete
</button>`,
  },
  {
    id: 'create-glide-actions', title: 'createGlideActions', tag: 'ui/createGlideActions',
    note: 'A record\'s UI actions: its form buttons, links and context menu. A newer instance sends them with the form, as `createGlideForm`\'s `actions`; this is for one that does not, and for actions with no form on the page. Like `createGlideForm` it returns the read itself. `enabled: false` asks for nothing and reads as `null`.',
    code: `const actions = createGlideActions(() => ({ table: 'incident', sysId: props.sysId }));

<Loading fallback="Loading…">
  <For each={actions()?.buttons}>{(action) => <Button>{action().name}</Button>}</For>
</Loading>`,
  },
];

export const categories: Category[] = [
  { title: 'Actions', demos: actions },
  { title: 'Inputs', demos: inputs },
  { title: 'Display', demos: display },
  { title: 'Navigation', demos: navigation },
  { title: 'Overlays', demos: overlays },
  { title: 'Records', demos: records },
];
