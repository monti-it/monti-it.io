import { useLanguage } from '../i18n/useLanguage'

const itemIcons = {
  contexte: '🧩',
  decision: '⚖️',
  frontiere: '🔒',
  identite: '🪪',
  risque: '⚠️',
  enseignement: '💡'
}

function AgenticCaseStudy() {
  const { t } = useLanguage()
  const items = t('agenticCaseStudy.items')

  return (
    <section className="section">
      <div className="section-header">
        <p className="eyebrow">{t('agenticCaseStudy.eyebrow')}</p>
        <h2>{t('agenticCaseStudy.title')}</h2>
        <p className="muted">{t('agenticCaseStudy.subtitle')}</p>
      </div>
      <p className="lead">{t('agenticCaseStudy.intro')}</p>
      <div className="grid grid-wide">
        {Object.entries(items).map(([key, item]) => (
          <article key={key} className="card card-gradient">
            <div className="card-icon" aria-hidden="true">
              {itemIcons[key]}
            </div>
            <h3>{item.title}</h3>
            <p>{item.description}</p>
            {item.highlights && (
              <div className="highlight-tags">
                {item.highlights.map((highlight, index) => (
                  <span key={index} className="highlight-tag">
                    {highlight}
                  </span>
                ))}
              </div>
            )}
          </article>
        ))}
      </div>
    </section>
  )
}

export default AgenticCaseStudy
