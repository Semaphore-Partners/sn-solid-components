// A page to look at the /ui spike in a real browser. Not part of the docs
// site's navigation; open /ui.html while `pnpm docs` runs.
import { createMemo, createSignal, For } from 'solid-js';
import { render } from '@solidjs/web';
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

const VARIANTS: ButtonVariant[] = ['primary', 'secondary', 'tertiary', 'negative', 'bare'];
const SIZES: ButtonSize[] = ['xs', 'sm', 'md', 'lg', 'xl'];

function Star() {
  return (
    <svg width="15" height="15" viewBox="0 0 15 15" aria-hidden="true">
      <path d="M7.5 1l1.9 4.2 4.6.5-3.4 3.1.9 4.5-4-2.3-4 2.3.9-4.5L1 5.7l4.6-.5z" fill="currentColor" />
    </svg>
  );
}

function Spike() {
  const [dark, setDark] = createSignal(false);
  const [clicks, setClicks] = createSignal(0);
  return (
    <main
      style={{
        padding: '24px',
        'min-height': '100vh',
        background: 'var(--ds-bg-surface)',
        color: 'var(--ds-text-primary)',
        'font-family': 'var(--ds-font-family-body)',
      }}
    >
      <h1>/ui spike</h1>
      <p>
        {/* The theme goes on the root element: a dialog is portalled to the
            body, outside anything nested deeper. */}
        <Button
          variant="secondary"
          size="sm"
          onClick={() => {
            const next = !dark();
            document.documentElement.dataset.theme = next ? 'dark' : 'light';
            setDark(next);
          }}
        >
          {dark() ? 'Light theme' : 'Dark theme'}
        </Button>{' '}
        <span id="clicks">Clicks: {clicks()}</span>
      </p>

      <h2>Button</h2>
      <For each={SIZES}>
        {(size) => (
          <p style={{ display: 'flex', gap: '8px', 'align-items': 'center' }}>
            <For each={VARIANTS}>
              {(variant) => (
                <Button variant={variant} size={size} onClick={() => setClicks((count) => count + 1)}>
                  {variant} {size}
                </Button>
              )}
            </For>
            <Button size={size} startIcon={<Star />}>
              Icon
            </Button>
            <Button size={size} variant="secondary" iconOnly aria-label="Favourite">
              <Star />
            </Button>
            <Button size={size} disabled>
              Disabled
            </Button>
          </p>
        )}
      </For>

      <h2>Dialog</h2>
      <p style={{ display: 'flex', gap: '8px' }}>
        <Dialog>
          <DialogTrigger as={Button} variant="primary" id="open-dialog">
            Open dialog
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Delete the record?</DialogTitle>
              <DialogDescription>This removes INC0010001 and can't be undone.</DialogDescription>
            </DialogHeader>
            <DialogBody>
              <p>The record's work notes and attachments go with it.</p>
            </DialogBody>
            <DialogFooter>
              <DialogClose as={Button} variant="secondary">
                Cancel
              </DialogClose>
              <DialogClose as={Button} variant="negative">
                Delete
              </DialogClose>
            </DialogFooter>
          </DialogContent>
        </Dialog>
        <Dialog>
          <DialogTrigger as={Button} variant="secondary" id="open-sheet">
            Open side sheet
          </DialogTrigger>
          <DialogContent placement="end" size="sm">
            <DialogTitle>Details</DialogTitle>
            <DialogDescription>A sheet docked at the inline end.</DialogDescription>
          </DialogContent>
        </Dialog>
      </p>

      <h2>Heading</h2>
      <div id="headings">
        <For each={[1, 2, 3, 4, 5, 6] as const}>{(level) => <Heading level={level}>Heading {level}</Heading>}</For>
      </div>

      <h2>Badge</h2>
      <div id="badges" style={{ display: 'flex', gap: '8px', 'align-items': 'center', 'flex-wrap': 'wrap' }}>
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
      </div>

      <h2>Card, Separator, Progress</h2>
      <div style={{ display: 'flex', gap: '16px', 'align-items': 'flex-start' }}>
        <Card id="card" style={{ width: '320px' }}>
          <CardHeader>
            <CardTitle>INC0010001</CardTitle>
            <CardSubtitle>Network file shares access issue</CardSubtitle>
          </CardHeader>
          <CardBody>
            <p>Upload</p>
            <Progress id="progress" value={clicks() * 20} aria-label="Upload" />
            <Separator style={{ margin: '12px 0' }} />
            <Progress value={60} tone="positive" aria-label="Done" />
          </CardBody>
          <CardFooter>
            <Button size="sm" onClick={() => setClicks((count) => count + 1)}>
              Advance
            </Button>
          </CardFooter>
        </Card>
        <Card raised interactive style={{ width: '240px' }}>
          <CardBody>Raised and interactive</CardBody>
        </Card>
        <div style={{ display: 'flex', height: '48px', gap: '12px', 'align-items': 'center' }}>
          left <Separator orientation="vertical" /> right
        </div>
      </div>

      <h2>Tabs</h2>
      <Tabs id="tabs" defaultValue="notes">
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

      <h2>Accordion</h2>
      <Accordion id="accordion" collapsible defaultValue={['a']} style={{ 'max-width': '480px' }}>
        <AccordionItem value="a">
          <AccordionTrigger>What is this?</AccordionTrigger>
          <AccordionContent>ServiceNow's styles on Solid components.</AccordionContent>
        </AccordionItem>
        <AccordionItem value="b">
          <AccordionTrigger>Does it animate?</AccordionTrigger>
          <AccordionContent>It should open and close on height.</AccordionContent>
        </AccordionItem>
      </Accordion>

      <h2>Form controls</h2>
      <div id="controls" style={{ display: 'grid', gap: '16px', 'max-width': '420px' }}>
        <Field label="Short description" hint="One line" for="sd">
          <Input id="sd" placeholder="Type here" />
        </Field>
        <Field label="Caller" error="Caller is required" for="caller">
          <Input id="caller" invalid startIcon={<Star />} />
        </Field>
        <div style={{ display: 'flex', gap: '8px', 'align-items': 'center' }}>
          <For each={['xs', 'sm', 'md', 'lg'] as const}>{(size) => <Input size={size} placeholder={size} />}</For>
        </div>
        <Textarea placeholder="Work notes" rows={3} />
        <div style={{ display: 'flex', gap: '24px', 'align-items': 'center' }}>
          <Checkbox id="cb" label="Notify me" />
          <Checkbox checked="indeterminate" label="Some" />
          <Checkbox defaultChecked disabled label="Disabled" />
          <Checkbox data-readonly defaultChecked label="Read-only" />
        </div>
        <div style={{ display: 'flex', gap: '24px', 'align-items': 'center' }}>
          <Switch id="sw" label="Active" />
          <Switch defaultChecked disabled label="Disabled" />
        </div>
        <RadioGroup id="rg" defaultValue="2" orientation="horizontal" aria-label="Priority">
          <RadioGroupItem value="1" label="Critical" />
          <RadioGroupItem value="2" label="High" />
          <RadioGroupItem value="3" label="Moderate" disabled />
          <RadioGroupItem value="4" label="Low" />
        </RadioGroup>
        <div style={{ display: 'flex', gap: '16px', 'align-items': 'center' }}>
          <Toggle id="tg">Bold</Toggle>
          <ToggleGroup id="tgg" defaultValue="left">
            <ToggleGroupItem value="left">Left</ToggleGroupItem>
            <ToggleGroupItem value="center">Center</ToggleGroupItem>
            <ToggleGroupItem value="right">Right</ToggleGroupItem>
          </ToggleGroup>
        </div>
      </div>

      <h2>Overlays and Avatar</h2>
      <div id="overlays" style={{ display: 'flex', gap: '24px', 'align-items': 'center', padding: '48px 0 160px' }}>
        <Tooltip>
          <TooltipTrigger as={Button} id="tip-trigger" variant="secondary">
            Hover me
          </TooltipTrigger>
          <TooltipContent>Saves the record</TooltipContent>
        </Tooltip>
        <Popover>
          <PopoverTrigger as={Button} id="pop-trigger" variant="secondary">
            Popover
          </PopoverTrigger>
          <PopoverContent style={{ width: '240px' }}>
            <PopoverHeader>Filters</PopoverHeader>
            <p style={{ margin: '8px 12px' }}>Narrow the list.</p>
            <PopoverClose as={Button} size="sm" style={{ margin: '0 12px 12px' }}>
              Done
            </PopoverClose>
          </PopoverContent>
        </Popover>
        <HoverCard>
          <HoverCardTrigger id="hc-trigger" href="#abel">
            Abel Tuter
          </HoverCardTrigger>
          <HoverCardContent style={{ padding: '12px' }}>Service desk, building 4</HoverCardContent>
        </HoverCard>
        <AlertDialog>
          <AlertDialogTrigger as={Button} id="alert-trigger" variant="negative">
            Delete
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete the record?</AlertDialogTitle>
              <AlertDialogDescription>This can't be undone.</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel as={Button} variant="secondary">
                Cancel
              </AlertDialogCancel>
              <AlertDialogAction as={Button} variant="negative">
                Delete
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
        <Avatar fallback="AT" size="sm" />
        <Avatar fallback="AT" />
        <Avatar fallback="AT" size="lg" />
        <Avatar
          id="avatar-img"
          alt="Dot"
          fallback="D"
          src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='40' height='40'%3E%3Crect width='40' height='40' fill='%23086'/%3E%3C/svg%3E"
        />
      </div>

      <h2>Menus, Select, Slider, ScrollArea</h2>
      <div id="menus" style={{ display: 'flex', gap: '24px', 'align-items': 'flex-start', padding: '0 0 320px' }}>
        <DropdownMenu>
          <DropdownMenuTrigger as={Button} id="menu-trigger" variant="secondary">
            Actions
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuGroup>
              <DropdownMenuLabel>Record</DropdownMenuLabel>
              <DropdownMenuItem shortcut="⌘S">Save</DropdownMenuItem>
              <DropdownMenuItem disabled>Duplicate</DropdownMenuItem>
              <DropdownMenuItem variant="negative">Delete</DropdownMenuItem>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuCheckboxItem defaultChecked>Watch</DropdownMenuCheckboxItem>
            <DropdownMenuRadioGroup value="list">
              <DropdownMenuRadioItem value="list">List</DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="board">Board</DropdownMenuRadioItem>
            </DropdownMenuRadioGroup>
            <DropdownMenuSub>
              <DropdownMenuSubTrigger id="sub-trigger">Assign to</DropdownMenuSubTrigger>
              <DropdownMenuSubContent>
                <DropdownMenuItem>Me</DropdownMenuItem>
                <DropdownMenuItem>My group</DropdownMenuItem>
              </DropdownMenuSubContent>
            </DropdownMenuSub>
          </DropdownMenuContent>
        </DropdownMenu>
        <ContextMenu>
          <ContextMenuTrigger
            id="ctx-trigger"
            style={{ padding: '12px 16px', border: '1px dashed currentColor', 'border-radius': '8px' }}
          >
            Right-click me
          </ContextMenuTrigger>
          <ContextMenuContent>
            <ContextMenuItem>Copy sys_id</ContextMenuItem>
            <ContextMenuItem>Copy URL</ContextMenuItem>
          </ContextMenuContent>
        </ContextMenu>
        <div style={{ width: '220px' }}>
          <Select
            placeholder="Priority"
            options={[
              { value: '1', label: '1 - Critical' },
              { value: '2', label: '2 - High' },
              { value: '3', label: '3 - Moderate', disabled: true },
              { value: '4', label: '4 - Low' },
            ]}
          >
            <SelectTrigger id="select-trigger" aria-label="Priority" style={{ width: '100%' }}>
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
          >
            <SelectTrigger id="select-grouped" aria-label="Category" style={{ width: '100%' }}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent />
          </Select>
        </div>
        <div style={{ width: '220px', display: 'grid', gap: '16px' }}>
          <Slider id="slider" label="Volume" />
          <Slider defaultValue={[20, 80]} thumbLabels={['From', 'To']} label="Range" />
          <Slider defaultValue={[30]} disabled aria-label="Disabled" />
        </div>
        <ScrollArea id="scroll" style={{ height: '120px', width: '180px', border: '1px solid #8884', 'border-radius': '8px' }}>
          <For each={Array.from({ length: 20 }, (_, index) => index + 1)}>
            {(row) => <div style={{ padding: '4px 12px' }}>Row {row}</div>}
          </For>
        </ScrollArea>
      </div>

      <h2>NavigationMenu, NotificationMessage, ReadOnlyValue, Typeahead</h2>
      <div id="batch6" style={{ display: 'grid', gap: '20px', 'max-width': '640px', padding: '0 0 360px' }}>
        <NavigationMenu aria-label="Main">
          <NavigationMenuList>
            <NavigationMenuItem>
              <NavigationMenuLink href="#home" active>
                Home
              </NavigationMenuLink>
            </NavigationMenuItem>
            <NavigationMenuItem>
              <NavigationMenuTrigger id="nav-trigger">Work</NavigationMenuTrigger>
              <NavigationMenuContent>
                <div style={{ display: 'grid' }}>
                  <NavigationMenuLink href="#incidents">Incidents</NavigationMenuLink>
                  <NavigationMenuLink href="#changes">Changes</NavigationMenuLink>
                </div>
              </NavigationMenuContent>
            </NavigationMenuItem>
            <NavigationMenuItem>
              <NavigationMenuTrigger>Admin</NavigationMenuTrigger>
              <NavigationMenuContent>
                <NavigationMenuLink href="#properties">Properties</NavigationMenuLink>
              </NavigationMenuContent>
            </NavigationMenuItem>
          </NavigationMenuList>
        </NavigationMenu>
        <NavigationMenu id="nav-shared" aria-label="With a shared panel">
          <NavigationMenuList>
            <NavigationMenuItem>
              <NavigationMenuTrigger>Work</NavigationMenuTrigger>
              <NavigationMenuContent>
                <div style={{ display: 'grid', width: '220px' }}>
                  <NavigationMenuLink href="#incidents">Incidents</NavigationMenuLink>
                  <NavigationMenuLink href="#changes">Changes</NavigationMenuLink>
                  <NavigationMenuLink href="#problems">Problems</NavigationMenuLink>
                </div>
              </NavigationMenuContent>
            </NavigationMenuItem>
            <NavigationMenuItem>
              <NavigationMenuTrigger>Admin</NavigationMenuTrigger>
              <NavigationMenuContent>
                <div style={{ width: '140px' }}>
                  <NavigationMenuLink href="#properties">Properties</NavigationMenuLink>
                </div>
              </NavigationMenuContent>
            </NavigationMenuItem>
          </NavigationMenuList>
          <NavigationMenuViewport />
        </NavigationMenu>
        <NotificationStack id="notes">
          <NotificationMessage heading="Saved" detail="INC0000002">
            The incident was updated.
          </NotificationMessage>
          <NotificationMessage level="caution" onDismiss={() => {}}>
            Two fields were left empty.
          </NotificationMessage>
          <NotificationMessage level="negative" onDismiss={() => {}} autoDismiss={600000}>
            The save failed.
          </NotificationMessage>
        </NotificationStack>
        <ReadOnlyValue name="number" value="INC0000002" />
        <TypeaheadDemo />
      </div>
      <FormDemo />
      <ListDemo />
    </main>
  );
}


function TypeaheadDemo() {
  const PEOPLE = ['Abel Tuter', 'Beth Anglin', 'Charlie Whitherspoon', 'David Loo', 'Fred Luddy', 'Joe Employee'].map(
    (label, index) => ({ value: String(index), label }),
  );
  const [chosen, setChosen] = createSignal<(typeof PEOPLE)[number] | null>(PEOPLE[0]);
  const [query, setQuery] = createSignal('');
  const matches = () => (query() ? PEOPLE.filter((person) => person.label.toLowerCase().includes(query().toLowerCase())) : []);
  return (
    <Typeahead
      id="typeahead"
      aria-label="Caller"
      valueLabel={chosen()?.label}
      selectedValue={chosen()?.value}
      options={matches()}
      onSearch={setQuery}
      onSelect={setChosen}
      onClear={() => setChosen(null)}
    />
  );
}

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

function DirtyNote() {
  const dirty = useFormDirty();
  return <span id="form-dirty">{dirty()?.isDirty ? `Unsaved: ${dirty()!.dirtyFields.join(', ')}` : 'No unsaved changes'}</span>;
}

function FormDemo() {
  const [mode, setMode] = createSignal<'edit' | 'readonly' | 'display'>('edit');
  const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
  return (
    <>
      <h2 id="form">NowForm</h2>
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
        <div id="form-header" style={{ display: 'flex', 'align-items': 'center', gap: '12px', 'margin-bottom': '12px' }}>
          <DirtyNote />
          <NowFormActions actionOverrides={{ save: { label: 'Save (header)' } }} />
        </div>
        <NowForm
          schema={FORM_SCHEMA}
          ui={FORM_UI as never}
          mode={mode()}
          defaultData={{ number: 'INC0000002', short_description: 'Printer on fire', state: '2', urgency: 'Medium', opened_at: '2026-12-18 09:30:15', reopen_count: 1, active: true }}
          actions={{
            submit: { onSubmit: () => wait(1200) },
            cancel: { onCancel: () => {} },
            custom: [
              {
                name: 'escalate',
                label: 'Escalate',
                confirm: { title: 'Escalate this incident', description: 'The duty manager is paged.', confirmLabel: 'Escalate' },
                onClick: async (ctx) => {
                  await wait(600);
                  ctx.addMessages([{ level: 'caution', text: 'Escalated to the duty manager' }]);
                },
              },
            ],
          }}
        >
          <NowField name="short_description" validate={({ value }) => (String(value ?? '').length < 5 ? 'Say a little more' : null)} />
        </NowForm>
      </NowFormProvider>
      <h3>Loading</h3>
      <div id="form-skeleton">
        <NowInstanceProvider instance={{ httpClient: { request: () => new Promise(() => {}) } } as never}>
          <NowForm table="incident" sysId="never-loads" />
        </NowInstanceProvider>
      </div>
    </>
  );
}

const LIST_PRIORITY = [
  ['1', '1 - Critical', 'negative'],
  ['2', '2 - High', 'caution'],
  ['3', '3 - Moderate', 'info'],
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

function ListDemo() {
  const [clicked, setClicked] = createSignal('nothing yet');
  // What a table's list does on the instance, done here on a timer.
  const [sort, setSort] = createSignal<NowListSort | null>(null);
  const [offset, setOffset] = createSignal(0);
  const [pageSize, setPageSize] = createSignal(20);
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
  const fields = [...LIST_COLUMNS.map((column) => [column.field, column.label as string]), ['state', 'State'], ['category', 'Category'], ['caller_id', 'Caller'], ['sys_updated_on', 'Updated']];
  const fieldsOnly = {
    httpClient: {
      request: async () => {
        await new Promise((resolve) => setTimeout(resolve, 500));
        return {
          status: 200,
          data: { data: { GlideLayout_Query: { fieldNameListDataRetriever: { fieldGlideList: [{ fieldNameData: fields.map(([value, displayValue]) => ({ value, displayValue })) }] } } } },
        };
      },
    },
  };
  return (
    <>
      <h2 id="list">NowList</h2>
      <h3>Given records</h3>
      <p id="list-clicked">Opened: {clicked()}</p>
      <div id="list-data">
        <NowList
          records={LIST_ROWS.slice(0, 50)}
          columns={LIST_COLUMNS}
          caption="Fifty incidents, filtered and grouped in the page"
          onRowClick={(row) => setClicked(row.fields.number.displayValue)}
        />
      </div>
      <h3>As a table's list looks</h3>
      <div id="list-paged">
        <ListView
          records={pageRows()}
          columns={columns()}
          onEditColumns={() => setColumnsOpen(true)}
          caption="Sorting and paging, with a pretend instance that takes 0.9 s"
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
              await new Promise((resolve) => setTimeout(resolve, 600));
              setColumns(chosen.map((field) => LIST_COLUMNS.find((column) => column.field === field) ?? { field, label: fields.find(([name]) => name === field)?.[1] }));
              setColumnsOpen(false);
            }}
          />
        </NowInstanceProvider>
      </div>
      <h3>Loading, and failed</h3>
      <div id="list-skeleton">
        <NowInstanceProvider instance={{ httpClient: { request: () => new Promise(() => {}) } } as never}>
          <NowList table="incident" caption="Never answers" defaultLimit={5} />
        </NowInstanceProvider>
      </div>
      <div id="list-failed">
        <NowInstanceProvider instance={{ httpClient: { request: () => Promise.reject(new Error('offline')) } } as never}>
          <NowList table="incident" caption="Always fails" onError={() => {}} />
        </NowInstanceProvider>
      </div>
    </>
  );
}

// Last, so every constant above exists when the page first renders.
render(() => <Spike />, document.getElementById('root')!);
