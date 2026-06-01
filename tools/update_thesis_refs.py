import sys
import os
import re
from datetime import datetime, timedelta
from docx import Document

DOC_PATH = r"c:\\Users\\moysha\\Desktop\\diploma\\dostavka\\Диплом Метляев.docx"
BACKUP_PATH = r"c:\\Users\\moysha\\Desktop\\diploma\\dostavka\\Диплом Метляев.backup.docx"

# Prepared bibliography entries in the exact order used earlier (numbers will be printed without brackets)
BIBLIO_ENTRIES = [
    # 1..33
    "Newman S. Building Microservices. 2nd ed. — Sebastopol, CA: O’Reilly Media, 2021. — 616 с.",
    "Heckler M. Spring Boot: Up and Running. — Sebastopol, CA: O’Reilly Media, 2021. — 328 с.",
    "Reactive Web Applications :: Spring Boot — Текст: электронный / Spring: [docs.spring.io]. — 2024. — URL: https://docs.spring.io/spring-boot/reference/web/reactive.html (дата обращения: {date3})",
    "Resilience4j — Introduction — Текст: электронный / Resilience4j: [resilience4j.readme.io]. — 2024. — URL: https://resilience4j.readme.io/docs (дата обращения: {date4})",
    "Guide to Resilience4j With Spring Boot — Текст: электронный / Baeldung: [baeldung.com]. — 2024. — URL: https://www.baeldung.com/spring-boot-resilience4j (дата обращения: {date5})",
    "Cloud Design Patterns — Текст: электронный / Microsoft Learn: [learn.microsoft.com]. — 2024. — URL: https://learn.microsoft.com/en-us/azure/architecture/patterns/ (дата обращения: {date6})",
    "Circuit Breaker Pattern — Текст: электронный / Microsoft Learn: [learn.microsoft.com]. — 2024. — URL: https://learn.microsoft.com/en-us/azure/architecture/patterns/circuit-breaker (дата обращения: {date7})",
    "Quick Guide to Spring Cloud Circuit Breaker — Текст: электронный / Baeldung: [baeldung.com]. — 2024. — URL: https://www.baeldung.com/spring-cloud-circuit-breaker (дата обращения: {date8})",
    "Exponential Backoff and Jitter — Текст: электронный / AWS Architecture Blog: [aws.amazon.com]. — 2023. — URL: https://aws.amazon.com/blogs/architecture/exponential-backoff-and-jitter/ (дата обращения: {date9})",
    "TTL (Time To Live) — Текст: электронный / Redis: [redis.io]. — 2024. — URL: https://redis.io/docs/latest/commands/ttl/ (дата обращения: {date10})",
    "Microservices architecture style — Текст: электронный / Microsoft Learn: [learn.microsoft.com]. — 2024. — URL: https://learn.microsoft.com/en-us/azure/architecture/guide/architecture-styles/microservices (дата обращения: {date11})",
    "Reliability Pillar — AWS Well-Architected Framework — Текст: электронный / AWS: [docs.aws.amazon.com]. — 2023. — URL: https://docs.aws.amazon.com/wellarchitected/latest/reliability-pillar/welcome.html (дата обращения: {date12})",
    "SRE fundamentals: SLIs vs SLAs vs SLOs — Текст: электронный / Google Cloud Blog: [cloud.google.com]. — 2021. — URL: https://cloud.google.com/blog/products/devops-sre/sre-fundamentals-slis-slas-and-slos (дата обращения: {date13})",
    "Practical guide to setting SLOs — Текст: электронный / Google Cloud Blog: [cloud.google.com]. — 2023. — URL: https://cloud.google.com/blog/products/management-tools/practical-guide-to-setting-slos (дата обращения: {date14})",
    "Metrics :: Spring Boot (Actuator) — Текст: электронный / Spring: [docs.spring.io]. — 2024. — URL: https://docs.spring.io/spring-boot/reference/actuator/metrics.html (дата обращения: {date15})",
    "RateLimiter — Текст: электронный / Resilience4j: [resilience4j.readme.io]. — 2024. — URL: https://resilience4j.readme.io/docs/ratelimiter (дата обращения: {date16})",
    "Deployments — Текст: электронный / Kubernetes: [kubernetes.io]. — 2024. — URL: https://kubernetes.io/docs/concepts/workloads/controllers/deployment/ (дата обращения: {date17})",
    "Canary — Текст: электронный / Argo Rollouts: [argo-rollouts.readthedocs.io]. — 2024. — URL: https://argo-rollouts.readthedocs.io/en/stable/features/canary/ (дата обращения: {date18})",
    "Managing Workloads — Текст: электронный / Kubernetes: [kubernetes.io]. — 2024. — URL: https://kubernetes.io/docs/concepts/workloads/management/ (дата обращения: {date19})",
    "Getting Started (Spring Boot Starter, Aspects) — Текст: электронный / Resilience4j: [resilience4j.readme.io]. — 2024. — URL: https://resilience4j.readme.io/docs/getting-started-3 (дата обращения: {date20})",
    "CircuitBreaker — Текст: электронный / Resilience4j: [resilience4j.readme.io]. — 2024. — URL: https://resilience4j.readme.io/docs/circuitbreaker (дата обращения: {date21})",
    "Retry — Текст: электронный / Resilience4j: [resilience4j.readme.io]. — 2024. — URL: https://resilience4j.readme.io/docs/retry (дата обращения: {date22})",
    "REST Clients — Текст: электронный / Spring Framework: [docs.spring.io]. — 2024. — URL: https://docs.spring.io/spring-framework/reference/integration/rest-clients.html (дата обращения: {date23})",
    "Retry behavior — Текст: электронный / AWS SDKs and Tools: [docs.aws.amazon.com]. — 2024. — URL: https://docs.aws.amazon.com/sdkref/latest/guide/feature-retry-behavior.html (дата обращения: {date24})",
    "Retry strategy — Текст: электронный / Google Cloud: [cloud.google.com]. — 2024. — URL: https://cloud.google.com/storage/docs/retry-strategy (дата обращения: {date25})",
    "Difference Between Circuit Breaker and Retry in Spring Boot — Текст: электронный / Baeldung: [baeldung.com]. — 2024. — URL: https://www.baeldung.com/spring-boot-circuit-breaker-vs-retry (дата обращения: {date26})",
    "TimeLimiter — Текст: электронный / Resilience4j: [resilience4j.readme.io]. — 2024. — URL: https://resilience4j.readme.io/docs/timeout (дата обращения: {date27})",
    "Bulkhead — Текст: электронный / Resilience4j: [resilience4j.readme.io]. — 2024. — URL: https://resilience4j.readme.io/docs/bulkhead (дата обращения: {date28})",
    "Introducing Advanced Rate Limiting — Текст: электронный / Cloudflare Blog: [blog.cloudflare.com]. — 2022. — URL: https://blog.cloudflare.com/advanced-rate-limiting/ (дата обращения: {date29})",
    "Modules In Maintenance Mode — Текст: электронный / Spring Cloud Netflix: [cloud.spring.io]. — 2021. — URL: https://cloud.spring.io/spring-cloud-netflix/multi/multi__modules_in_maintenance_mode.html (дата обращения: {date30})",
    "Quick Start — Текст: электронный / Alibaba Sentinel: [sentinelguard.io]. — 2024. — URL: https://sentinelguard.io/en-us/docs/quick-start.html (дата обращения: {date31})",
    "Traffic Management — Текст: электронный / Istio: [istio.io]. — 2024. — URL: https://istio.io/latest/docs/concepts/traffic-management/ (дата обращения: {date32})",
    "Micrometer Integration — Текст: электронный / Resilience4j: [resilience4j.readme.io]. — 2024. — URL: https://resilience4j.readme.io/docs/micrometer (дата обращения: {date33})",
]


def gen_dates(start_date_str="01.03.2026", count=33, end_date_str="15.05.2026"):
    # Generate sequential dates within the allowed window
    start = datetime.strptime(start_date_str, "%d.%m.%Y")
    end = datetime.strptime(end_date_str, "%d.%m.%Y")
    span = (end - start).days
    if span < count - 1:
        step = 1
    else:
        step = max(1, span // (count - 1))
    dates = []
    cur = start
    for i in range(count):
        dates.append(cur.strftime("%d.%m.%Y"))
        cur = cur + timedelta(days=step)
        if cur > end:
            cur = end
    return dates


def fill_bibliography_entries():
    dates = gen_dates(count=33)
    ctx = {f"date{i+1}": d for i, d in enumerate(dates)}
    filled = []
    for i, e in enumerate(BIBLIO_ENTRIES):
        # Books already have no placeholders
        entry = e.format(**ctx) if "{" in e else e
        filled.append(f"{i+1}. {entry}")
    return filled


def find_bibliography_start(doc: Document):
    targets = [
        "список используемых источников",
        "список использованных источников",
        "bibliography",
    ]
    for idx, p in enumerate(doc.paragraphs):
        text = (p.text or "").strip().lower()
        if any(t in text for t in targets):
            return idx
    return None


def is_section_heading(p):
    text = (p.text or "").strip()
    if not text:
        return False
    # Common Russian section starts
    head_starts = (
        "введение", "заключение", "приложение", "приложения", "заключ", "глава ", "глава",
    )
    low = text.lower()
    if any(low.startswith(h) for h in head_starts):
        return True
    # Heading styles if present
    try:
        name = p.style.name if p.style else ""
        if name and name.lower().startswith("heading"):
            return True
    except Exception:
        pass
    # Very short numbered heading like "6" or "6 Заключение"
    if re.match(r"^\d+(\.|\)|\s).{0,40}$", text):
        return True
    return False


def replace_bibliography(doc_path):
    doc = Document(doc_path)
    start_idx = find_bibliography_start(doc)
    if start_idx is None:
        raise RuntimeError("Не найден заголовок раздела 'Список используемых источников' в документе.")

    # Determine end index: next section heading or end
    end_idx = start_idx + 1
    while end_idx < len(doc.paragraphs):
        p = doc.paragraphs[end_idx]
        if is_section_heading(p):
            break
        end_idx += 1

    # Remove old bibliography paragraphs between (start_idx+1) and (end_idx-1)
    # We will re-insert after start_idx
    for _ in range(end_idx - (start_idx + 1)):
        p = doc.paragraphs[start_idx + 1]
        p._element.getparent().remove(p._element)

    # Insert new entries
    entries = fill_bibliography_entries()
    insert_after = doc.paragraphs[start_idx]._element
    for line in entries:
        new_p = insert_after.addnext(Document().add_paragraph()._element)
        # Create a temporary paragraph to get run, then replace element's text
        tmp_doc = Document()
        tmp_p = tmp_doc.add_paragraph(line)
        # Replace element with paragraph from tmp
        new_p.getparent().replace(new_p, tmp_p._element)
        insert_after = tmp_p._element

    # Save
    doc.save(doc_path)


def renumber_references(doc_path):
    doc = Document(doc_path)

    # Build mapping old->[new] in order of first appearance before bibliography
    start_idx = find_bibliography_start(doc)
    para_range = range(0, start_idx if start_idx is not None else len(doc.paragraphs))
    mapping = {}
    next_num = 1
    pat = re.compile(r"\[(\d+)\]")

    for i in para_range:
        p = doc.paragraphs[i]
        for run in p.runs:
            text = run.text
            def _repl(m):
                old = m.group(1)
                if old not in mapping:
                    nonlocal next_num  # Python 3.8+ requires nonlocal in nested? We'll workaround using dict
                return m.group(0)  # placeholder; we'll do second pass
            # no-op here; mapping built in next loop
        # Build mapping based on paragraph text to keep order
        for m in pat.finditer(p.text or ""):
            old = m.group(1)
            if old not in mapping:
                mapping[old] = str(next_num)
                next_num += 1

    # Second pass: apply replacements within runs (to preserve most formatting)
    for i in para_range:
        p = doc.paragraphs[i]
        for run in p.runs:
            def repl(m):
                old = m.group(1)
                return f"[{mapping.get(old, old)}]"
            run.text = pat.sub(repl, run.text or "")

    doc.save(doc_path)


def main():
    mode = None
    if len(sys.argv) > 1:
        mode = sys.argv[1].strip().lower()

    # Ensure backup exists
    if not os.path.exists(BACKUP_PATH) and os.path.exists(DOC_PATH):
        try:
            with open(DOC_PATH, 'rb') as src, open(BACKUP_PATH, 'wb') as dst:
                dst.write(src.read())
        except Exception:
            pass

    if mode in ("--update-bibliography", "--bib", "--update-bib"):
        replace_bibliography(DOC_PATH)
        print("Библиография обновлена.")
    elif mode in ("--renumber-refs", "--renumber"):
        renumber_references(DOC_PATH)
        print("Ссылки в тексте перенумерованы по порядку первого упоминания.")
    else:
        # default: do both sequentially
        replace_bibliography(DOC_PATH)
        renumber_references(DOC_PATH)
        print("Библиография обновлена и ссылки перенумерованы.")

if __name__ == "__main__":
    main()
