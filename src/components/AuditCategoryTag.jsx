import { auditCategoryLabel, auditCategoryStyle } from '../utils/auditCategories.js'

function AuditCategoryTag({ category }) {
  return <span className={`audit-category-tag audit-category-tag--${auditCategoryStyle(category)}`}>
    <span className="audit-category-tag-dot" aria-hidden="true" />
    {auditCategoryLabel(category)}
  </span>
}

export default AuditCategoryTag
