// A page to look at the /ui spike in a real browser. Not part of the docs
// site's navigation; open /ui.html while `pnpm docs` runs.
import { createSignal, For } from 'solid-js';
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
    </main>
  );
}

render(() => <Spike />, document.getElementById('root')!);
