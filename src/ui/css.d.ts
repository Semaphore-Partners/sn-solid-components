// The styled entries import their stylesheets for the side effect.
declare module '*.css';
// The self-adopting entries take theirs as text.
declare module '*.css?raw' {
  const css: string;
  export default css;
}
