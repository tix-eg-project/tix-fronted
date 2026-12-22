#!/bin/bash
# nginx بيعرض robots.txt من نسخة بره المشروع، فتعديله على GitHub مكانش بيوصل للموقع.
# السكريبت ده بيشتغل مع كل نشر وبينسخ robots.txt بتاع المشروع مكان النسخة دي.
#
# بيلمس الملف بس لو محتواه نسخة سابقة من robots.txt بتاعنا (موجودة في تاريخ git)،
# ومش جوه مشروع git تاني. أي ملف غير كده بيتساب زي ما هو.
# الـ log عام على GitHub، فمابنطبعش مسارات السيرفر.
set -u
cd "$(dirname "$0")/.." || exit 1
project=$(pwd -P)
[ -s robots.txt ] || exit 1

updated=0
current=0
while IFS= read -r -d '' file; do
  if cmp -s robots.txt "$file"; then
    current=$((current + 1))
    continue
  fi
  git cat-file -e "$(git hash-object "$file")" 2>/dev/null || continue
  git -C "$(dirname "$file")" rev-parse --is-inside-work-tree >/dev/null 2>&1 && continue
  cp robots.txt "$file" && updated=$((updated + 1))
done < <(find ${ROBOTS_DIRS:-/var/www /usr/share/nginx /etc/nginx /srv /opt /home} -maxdepth 7 \
  \( -name node_modules -o -path "$project" \) -prune -o -type f -name 'robots*.txt' -print0 2>/dev/null)

echo "robots.txt: $updated updated, $current already current"
