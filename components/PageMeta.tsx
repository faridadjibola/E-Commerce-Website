import Head from 'next/head'
import { normalizeCanonicalPath, SITE_URL } from '../lib/metadata'

type PageMetaProps = {
  title: string
  description: string
  keywords?: string
  canonicalPath?: string
  noindex?: boolean
}

export default function PageMeta({ title, description, keywords, canonicalPath, noindex = false }: PageMetaProps) {
  const fullTitle = title.startsWith('Tochiwears |') ? title : `${title} | Tochiwears`
  const path = normalizeCanonicalPath(canonicalPath || '/')
  const canonical = `${SITE_URL}${path}`
  const image = `${SITE_URL}/images/tochiwears-social.webp`

  return (
    <Head>
      <title>{fullTitle}</title>
      <meta name="description" content={description} />
      {noindex && <meta name="robots" content="noindex,nofollow" />}
      {keywords && <meta name="keywords" content={keywords} />}
      <link rel="canonical" href={canonical} />
      <meta property="og:title" content={fullTitle} />
      <meta property="og:description" content={description} />
      <meta property="og:type" content="website" />
      <meta property="og:url" content={canonical} />
      <meta property="og:site_name" content="Tochiwears" />
      <meta property="og:image" content={image} />
      <meta property="og:image:width" content="1200" />
      <meta property="og:image:height" content="630" />
      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={fullTitle} />
      <meta name="twitter:description" content={description} />
      <meta name="twitter:image" content={image} />
    </Head>
  )
}
