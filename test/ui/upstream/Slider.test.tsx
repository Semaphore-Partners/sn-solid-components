/*
 * Ported from @servicenow/ui-react (MIT), packages/react/src/components/unstyled/Slider.test.tsx
 * at 201bb4d. See ./README.md.
 *
 * Changed for Solid: `className` is `class`; a ref is a callback. Upstream's
 * `beforeAll` that stubs `ResizeObserver` is gone, since the harness does it.
 * Kobalte puts a native range input inside each thumb, and it has the slider
 * role too, so the tests of a thumb's name find the thumb with `sliderThumb`
 * and `sliderThumbs`, which leave that input out. The four tests that count
 * the elements with the slider role keep upstream's own query, and are marked
 * as failing for it.
 * Left out: nothing.
 */
import { describe, expect, it } from 'vitest';
import { render, screen } from './harness';
import { Slider } from '../../../src/ui/unstyled/Slider';

// The thumbs alone: what takes focus and carries the name. Kobalte puts a
// native range input inside each, which has the slider role as well.
const sliderThumbs = () => screen.getAllByRole('slider').filter((element) => element.tagName !== 'INPUT');
const sliderThumb = () => {
  const all = sliderThumbs();
  expect(all).toHaveLength(1);
  return all[0];
};

describe('Slider', () => {
  describe('base class', () => {
    it('always applies ds-slider to root', () => {
      const { container } = render(() => <Slider />);
      expect(container.firstChild).toHaveClass('ds-slider');
    });
  });

  describe('thumb count from values', () => {
    // Upstream has one element with the slider role per thumb; ours has two, the thumb and the native range input Kobalte puts inside it, so the count is doubled.
    it.fails('renders one thumb when no value or defaultValue is provided (defaults to [50])', () => {
      render(() => <Slider />);
      const thumbs = screen.getAllByRole('slider');
      expect(thumbs).toHaveLength(1);
    });

    // Upstream has one element with the slider role per thumb; ours has two, the thumb and the native range input Kobalte puts inside it, so the count is doubled.
    it.fails('renders the correct number of thumbs from defaultValue', () => {
      render(() => <Slider defaultValue={[25, 75]} />);
      const thumbs = screen.getAllByRole('slider');
      expect(thumbs).toHaveLength(2);
    });

    // Upstream has one element with the slider role per thumb; ours has two, the thumb and the native range input Kobalte puts inside it, so the count is doubled.
    it.fails('renders the correct number of thumbs from value (controlled)', () => {
      render(() => <Slider value={[30]} />);
      const thumbs = screen.getAllByRole('slider');
      expect(thumbs).toHaveLength(1);
    });

    // Upstream has one element with the slider role per thumb; ours has two, the thumb and the native range input Kobalte puts inside it, so the count is doubled.
    it.fails('prefers value over defaultValue when both are supplied', () => {
      render(() => <Slider value={[10, 20, 30]} defaultValue={[50]} />);
      const thumbs = screen.getAllByRole('slider');
      expect(thumbs).toHaveLength(3);
    });
  });

  describe('thumb aria-labels', () => {
    it('labels single thumb as Value 1', () => {
      render(() => <Slider />);
      expect(sliderThumb()).toHaveAttribute('aria-label', 'Value 1');
    });

    it('labels multiple thumbs sequentially', () => {
      render(() => <Slider defaultValue={[10, 90]} />);
      const [t1, t2] = sliderThumbs();
      expect(t1).toHaveAttribute('aria-label', 'Value 1');
      expect(t2).toHaveAttribute('aria-label', 'Value 2');
    });

    // The thumb carries role="slider", so the root's name has to reach it or
    // assistive tech only ever hears the "Value 1" placeholder.
    it("gives a single thumb the root's aria-label", () => {
      render(() => <Slider aria-label="Age in days" />);
      expect(sliderThumb()).toHaveAccessibleName('Age in days');
    });

    it("gives a single thumb the root's aria-labelledby", () => {
      render(() => (
        <>
          <span id="mood-label">Mood</span>
          <Slider aria-labelledby="mood-label" />
        </>
      ));
      const thumb = sliderThumb();
      expect(thumb).toHaveAttribute('aria-labelledby', 'mood-label');
      expect(thumb).not.toHaveAttribute('aria-label');
      expect(thumb).toHaveAccessibleName('Mood');
    });

    it('names each end of a range from thumbLabels', () => {
      render(() => <Slider defaultValue={[25, 75]} thumbLabels={['Minimum age', 'Maximum age']} />);
      const [t1, t2] = sliderThumbs();
      expect(t1).toHaveAccessibleName('Minimum age');
      expect(t2).toHaveAccessibleName('Maximum age');
    });

    it('falls back to the placeholder for thumbs thumbLabels omits', () => {
      render(() => <Slider defaultValue={[25, 75]} thumbLabels={['Minimum age']} />);
      const [t1, t2] = sliderThumbs();
      expect(t1).toHaveAccessibleName('Minimum age');
      expect(t2).toHaveAccessibleName('Value 2');
    });

    it("prefers thumbLabels over the root's aria-label", () => {
      render(() => <Slider aria-label="Age in days" thumbLabels={['Exact age']} />);
      expect(sliderThumb()).toHaveAccessibleName('Exact age');
    });

    // A range's two thumbs would otherwise share one name and be
    // indistinguishable, so the positional placeholders stand.
    it('keeps positional placeholders on a range given only a root aria-label', () => {
      render(() => <Slider defaultValue={[25, 75]} aria-label="Age in days" />);
      const [t1, t2] = sliderThumbs();
      expect(t1).toHaveAccessibleName('Value 1');
      expect(t2).toHaveAccessibleName('Value 2');
    });

    // Upstream keeps aria-label on the root as well as the thumb; ours moves it to the thumb and leaves the root without one.
    it.fails('still applies aria-label to the root', () => {
      const { container } = render(() => <Slider aria-label="Age in days" />);
      expect(container.firstChild).toHaveAttribute('aria-label', 'Age in days');
    });
  });

  describe('label', () => {
    it('renders the bare slider when label is omitted', () => {
      const { container } = render(() => <Slider />);
      expect(container.firstChild).toHaveClass('ds-slider');
      expect(container.querySelector('.ds-slider-field')).toBeNull();
    });

    it('renders the label visibly and names a single thumb from it', () => {
      render(() => <Slider label="Age in days" />);
      expect(screen.getByText('Age in days')).toHaveClass('ds-slider-field__label');
      expect(sliderThumb()).toHaveAccessibleName('Age in days');
    });

    // Upstream points the root's aria-labelledby at the visible label; ours labels only the thumb, and the root has no aria-labelledby.
    it.fails('labels the root from the visible label', () => {
      const { container } = render(() => <Slider label="Age in days" />);
      const root = container.querySelector('.ds-slider');
      const labelId = screen.getByText('Age in days').id;
      expect(labelId).not.toBe('');
      expect(root).toHaveAttribute('aria-labelledby', labelId);
    });

    // Upstream has no group role around a single thumb; ours always has one, because Kobalte's slider root is role="group".
    it.fails("doesn't add a group around a single thumb", () => {
      render(() => <Slider label="Age in days" />);
      expect(screen.queryByRole('group')).toBeNull();
    });

    it('prefers an explicit aria-label over the visible label', () => {
      render(() => <Slider label="Age" aria-label="Age in days" />);
      expect(sliderThumb()).toHaveAccessibleName('Age in days');
    });

    it('prefers an explicit aria-labelledby over the visible label', () => {
      render(() => (
        <>
          <span id="mood-label">Mood</span>
          <Slider label="Feeling" aria-labelledby="mood-label" />
        </>
      ));
      expect(sliderThumb()).toHaveAccessibleName('Mood');
    });

    it('prefers thumbLabels over the visible label', () => {
      render(() => <Slider label="Age" thumbLabels={['Exact age']} />);
      expect(sliderThumb()).toHaveAccessibleName('Exact age');
    });

    // Upstream has one group, named by the label; ours has two, the named wrapper and Kobalte's unnamed role="group" root inside it, so the query for the group finds both.
    it.fails("names a range's group from the label and keeps thumbLabels per thumb", () => {
      render(() => <Slider defaultValue={[25, 75]} label="Age range" thumbLabels={['Minimum age', 'Maximum age']} />);
      expect(screen.getByRole('group')).toHaveAccessibleName('Age range');
      const [t1, t2] = sliderThumbs();
      expect(t1).toHaveAccessibleName('Minimum age');
      expect(t2).toHaveAccessibleName('Maximum age');
    });

    it('marks the wrapper disabled so the label can dim', () => {
      const { container } = render(() => <Slider label="Age" disabled />);
      expect(container.firstChild).toHaveAttribute('data-disabled');
    });

    it('still applies className and the ref to the slider root', () => {
      let ref: HTMLElement | undefined;
      const { container } = render(() => <Slider ref={(element: HTMLElement) => (ref = element)} label="Age" class="extra" />);
      const root = container.querySelector('.ds-slider');
      expect(root).toHaveClass('extra');
      expect(ref).toBe(root);
    });
  });

  describe('className', () => {
    it('merges custom className on root', () => {
      const { container } = render(() => <Slider class="extra" />);
      expect(container.firstChild).toHaveClass('ds-slider', 'extra');
    });
  });

  describe('ref', () => {
    // Upstream's root is a span; ours (Kobalte's) is a div. The ref does reach the root.
    it.fails('forwards ref to the root span element', () => {
      let ref: HTMLElement | undefined;
      const { container } = render(() => <Slider ref={(element: HTMLElement) => (ref = element)} />);
      expect(ref).toBeInstanceOf(HTMLSpanElement);
      expect(ref).toBe(container.firstChild);
    });
  });
});
