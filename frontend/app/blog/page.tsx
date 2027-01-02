import { redirect } from 'next/navigation';

// French is the site's default language; the page links to the English version.
export default function BlogIndex() {
    redirect('/blog/fr');
}
