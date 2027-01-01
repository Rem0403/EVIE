// Google's own "Sign in with Google" button (its light and dark pictures, from Google's branding files). Google's
// rules: the logo, words, colors and proportions stay exactly as they come, so don't redraw or restyle it.
// https://developers.google.com/identity/branding-guidelines
export default function GoogleButton(props) {
  return <button type="button" className="google-btn" aria-label="Sign in with Google" {...props} />;
}
