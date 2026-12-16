from copy import deepcopy
from datetime import date, timedelta
from io import BytesIO
from pathlib import Path
from xml.sax.saxutils import escape
from zoneinfo import ZoneInfo

from reportlab.graphics.shapes import Drawing, Rect, String
from reportlab.lib.colors import HexColor
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import (
    LongTable, PageBreak, Paragraph, SimpleDocTemplate, Table,
)


N, T, G, F, W = map(HexColor, [
    "#102941", "#00766F", "#50667B", "#F1F6F8", "#FFFFFF",
])
R, B = "Helvetica", "Helvetica-Bold"
fonts = Path(__file__).parent / "fonts"
if all((fonts / f"Inter-{w}.ttf").exists() for w in ("Regular", "Bold")):
    R, B = "PulseRegular", "PulseBold"
    for key, weight in [(R, "Regular"), (B, "Bold")]:
        pdfmetrics.registerFont(TTFont(key, str(fonts / f"Inter-{weight}.ttf")))


def fmt(v):
    if v is None:
        return "N/A"
    if isinstance(v, date):
        return v.strftime("%d %b %Y")
    if isinstance(v, float):
        return f"{v:,.2f}"
    if isinstance(v, int):
        return f"{v:,}"
    return str(v).replace("_", " ")


def pct(v):
    return "N/A" if v is None else f"{v:.2f}%"


def p(s, size=10, color=N, bold=False, gap=0, keep=False, align=0):
    return Paragraph(escape(str(s)), ParagraphStyle(
        "pulse", fontName=B if bold else R, fontSize=size,
        leading=size + 3, textColor=color, spaceBefore=gap,
        keepWithNext=keep, alignment=align,
    ))


def grid(headers, rows, widths, left=1, dense=False):
    size, pad = (8.4, 1.35) if dense else (9, 4)
    data = []
    for i, row in enumerate([headers, *rows]):
        data.append([
            p(fmt(v), size if i else 8, N if i else W,
              i == 0, align=0 if j < left else 2)
            for j, v in enumerate(row)
        ])
    return LongTable(data, colWidths=widths, repeatRows=1, splitInRow=1,
                     spaceBefore=9, style=[
        ("BACKGROUND", (0, 0), (-1, 0), N),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [F, W]),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("TOPPADDING", (0, 0), (-1, -1), pad),
        ("BOTTOMPADDING", (0, 0), (-1, -1), pad),
    ])


def daily(rows, key):
    values = [(r["report_date"], r[key]) for r in rows if r[key] is not None]
    if not values:
        return p("No released observations.", 10, G, gap=8)
    chart = Drawing(540, 155)
    start, end = rows[0]["report_date"], rows[-1]["report_date"]
    step = 492 / ((end - start).days + 1)
    peak = max(v for _, v in values)
    for tick in sorted({0, peak // 2, peak}):
        y = 28 + tick * 103 / max(1, peak)
        chart.add(Rect(44, y, 496, 0.6, fillColor=F, strokeColor=None))
        chart.add(String(38, y - 3, fmt(tick), fontName=R, fontSize=8,
                         fillColor=G, textAnchor="end"))
    for day, value in values:
        x = 44 + ((day - start).days + 0.5) * step
        w = min(12, step * 0.8)
        color = T if day.weekday() < 5 else HexColor("#869DAF")
        chart.add(Rect(x - w / 2, 28, w, 103 * value / max(1, peak),
                       fillColor=color, strokeColor=None))
        if value == 0:
            chart.add(Rect(x - 1, 25, 2, 2, fillColor=color, strokeColor=None))
    for i in range(5 if step < 100 else 1):
        day = start + timedelta(days=round((end - start).days * i / 4))
        chart.add(String(44 + 123 * i, 9, day.strftime("%d %b"),
                         fontName=R, fontSize=8, fillColor=G,
                         textAnchor="end" if i == 4 else "middle" if i else "start"))
    return chart


def generate_report_pdf(report) -> bytes:
    cfg = report.configuration
    if cfg.format != "pdf" or not report.data_available:
        raise ValueError("An available PDF report is required.")
    sections = {s.section_id: s.rows if s.data_available else []
                for s in report.sections}
    dates = {d.dataset_name: fmt(d.latest_data_date) for d in report.datasets}
    stamp = report.generated_at.astimezone(ZoneInfo("Asia/Kolkata"))
    product = {"all": "All products", "paid_copilot": "Microsoft 365 Copilot",
               "teams_premium": "Teams Premium"}[cfg.product]
    trend = sorted(sections.get("copilot_trends", []), key=lambda r: r["report_date"])
    metrics = {r["metric"]: r["value"] for r in sections.get("copilot_summary", [])}
    inventory = sections.get("license_inventory", [])
    seats = sections.get("seat_optimization", [])
    history = sections.get("seat_inventory_history", [])
    teams = sections.get("teams_license_history", [])
    story = []

    def page(title, subtitle):
        if story:
            story.append(PageBreak())
        story.extend([p(title, 23, N, True, keep=True), p(subtitle, 10, G, gap=7)])

    def heading(text):
        story.append(p(text, 14, N, True, 20, True))

    def note(text):
        story.append(p(text, 9, G, gap=9))

    def callout(title, body):
        story.append(Table([[[
            p(title, 10, T, True), p(body, 9, N, gap=5),
        ]]], colWidths=[540], spaceBefore=16, style=[
            ("BACKGROUND", (0, 0), (-1, -1), HexColor("#E6F6F2")),
            ("LINEBEFORE", (0, 0), (0, 0), 3, T),
            ("LEFTPADDING", (0, 0), (-1, -1), 12),
            ("TOPPADDING", (0, 0), (-1, -1), 10),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 10),
        ]))

    def plot(key, label):
        if not trend or not cfg.include_charts:
            return
        heading(label)
        story.append(daily(trend, key))
        note("Teal shows weekdays and grey shows weekends. A small mark below the axis indicates zero.")

    is_teams = cfg.template == "teams_premium"
    if is_teams:
        for row in (*inventory, *seats, *history, *sections.get("department_licenses", [])):
            if row.get("category", row.get("product_category")) != "teams_premium":
                raise ValueError("Expected Teams Premium rows only.")
        page("Teams Premium license capacity",
             f"Inventory as of {dates.get('License Inventory','N/A')}    /    History {cfg.period_code}")
        if len({r["snapshot_date"] for r in inventory}) > 1:
            raise ValueError("Teams inventory dates differ. A common snapshot is required.")
        if inventory:
            keys = ["enabled_seats", "assigned_seats", "available_seats", "overallocated_seats"]
            values = [sum(r[k] for r in inventory) for k in keys]
            labels = ["Enabled seats", "Assigned seats", "Available seats", "Overallocated"]
            story.append(Table([[
                [p(a, 10, W, True), p(fmt(v), 23, W, True, 7)]
                for a, v in zip(labels, values)
            ]], colWidths=[135]*4, spaceBefore=16, style=[
                ("BACKGROUND", (0,0), (-1,-1), N),
                ("TOPPADDING", (0,0), (-1,-1), 14),
                ("BOTTOMPADDING", (0,0), (-1,-1), 14),
                ("LEFTPADDING", (0,0), (-1,-1), 12),
            ]))
            if values[0]:
                note(f"Overall allocation    {pct(100*values[1]/values[0])}    /    Free and excess seats are counted separately by product.")
            if cfg.include_charts:
                heading("Enabled and assigned seats")
                peak = max(1, max(max(r[k] for k in keys[:2]) for r in inventory))
                for r in inventory:
                    story.append(p(fmt(r["product"]),10,N,True,10,True))
                    for key, label, color in zip(keys, ["Enabled","Assigned"], [G,T]):
                        bar = Drawing(350,11)
                        bar.add(Rect(0,0,350,8,fillColor=F,strokeColor=None))
                        bar.add(Rect(0,0,350*r[key]/peak,8,fillColor=color,strokeColor=None))
                        story.append(Table([[p(label,9,G),bar,p(fmt(r[key]),align=2)]],
                                           colWidths=[105,365,70]))
            heading("Allocation by product")
            story.append(grid(["Product","Enabled","Assigned","Free","Excess","Rate"],
                [[r["product"], *[r[k] for k in keys], pct(r["allocation_percent"])]
                 for r in inventory], [210,65,67,56,63,79]))
            for r in inventory:
                name = fmt(r["product"])
                excess, free = r["overallocated_seats"], r["available_seats"]
                if excess:
                    callout("Assignments above capacity",
                            f"{name} exceeds enabled capacity by {excess}. Other products may have different eligibility rules.")
                elif free:
                    callout("Available capacity", f"{name} has {free} unassigned seats. This count does not establish actual demand.")
        else:
            note("No current Teams Premium inventory is available.")
        if teams:
            coverage = f"{len(teams)} complete snapshots in the {cfg.period_code[1:]}-day window"
            if cfg.include_charts:
                page("License movement", coverage)
            else:
                heading("License movement")
                note(coverage)
            ordered = sorted(teams, key=lambda r:r["snapshot_date"])
            note(f'First observation   {fmt(ordered[0]["snapshot_date"])}     /     Latest observation   {fmt(ordered[-1]["snapshot_date"])}')
            if cfg.include_charts:
                for key, title in [("assigned_seats","Assigned seats"),
                                   ("available_seats","Available seats"),
                                   ("allocation_percent","Allocation rate (%)")]:
                    heading(title)
                    story.append(daily([dict(report_date=r["snapshot_date"], value=r[key])
                                        for r in ordered], "value"))
                note("Teal bars show weekdays and grey bars show weekends. Marks below the axis indicate zero.")
            note("Only complete dates appear. The gaps between snapshots have no estimated values.")

    elif cfg.template == "seat_optimization":
        page("Seat Optimization", f"{product}    /    {cfg.period_code} inventory history")
        if inventory:
            snapshots = {r["snapshot_date"] for r in inventory}
            if len(snapshots) == 1:
                cards = [("Enabled seats","enabled_seats"),("Assigned seats","assigned_seats"),
                         ("Free seats","available_seats"),("Excess assignments","overallocated_seats")]
                story.append(Table([[[p(title,9,W,True),p(fmt(sum(r[k] for r in inventory)),22,W,True,7)]
                                      for title,k in cards]],colWidths=[135]*4,spaceBefore=16,style=[
                    ("BACKGROUND",(0,0),(-1,-1),N),("LEFTPADDING",(0,0),(-1,-1),10),
                    ("TOPPADDING",(0,0),(-1,-1),14),("BOTTOMPADDING",(0,0),(-1,-1),14)]))
            for day in sorted(snapshots,reverse=True):
                current = [r for r in inventory if r["snapshot_date"] == day]
                heading("License capacity   /   " + fmt(day))
                story.append(grid(["Product","Enabled","Assigned","Free","Excess","Allocated"],
                    [[r["product"],r["enabled_seats"],r["assigned_seats"],r["available_seats"],
                      r["overallocated_seats"],pct(r["allocation_percent"])] for r in current],
                    [202,65,69,57,64,83]))
            note("Free seats and excess assignments are counted separately for each product. Eligibility can differ across products.")
            if cfg.include_charts and len(snapshots)==1:
                heading("Share of enabled seats assigned")
                peak = max([100]+[r["allocation_percent"] or 0 for r in inventory])
                for r in inventory:
                    value = r["allocation_percent"]
                    chart = Drawing(228,18)
                    if value is not None:
                        cap = 22400/peak
                        chart.add(Rect(0,3,224,11,fillColor=F,strokeColor=None))
                        chart.add(Rect(0,3,min(100,value)*224/peak,11,fillColor=T,strokeColor=None))
                        if value>100:
                            chart.add(Rect(cap,3,(value-100)*224/peak,11,fillColor=HexColor("#C55B21"),strokeColor=None))
                        chart.add(Rect(cap,0,1.3,17,fillColor=N,strokeColor=None))
                    story.append(Table([[p(fmt(r["product"]),9),chart,p(pct(value),10,N,True,align=2)]],
                                        colWidths=[222,241,77]))
                note("The vertical mark shows 100% of enabled capacity. Orange shows assignments above that limit.")
            heading("Capacity by product")
            for r in sorted(inventory,key=lambda x:(-x["overallocated_seats"],x["available_seats"])):
                excess,free = r["overallocated_seats"],r["available_seats"]
                if excess:
                    msg = f'{r["assigned_seats"]} assignments exceed the {r["enabled_seats"]} enabled seats by {excess}.'
                elif free:
                    msg = f'{free} seats remain available for eligible requests. The inventory does not show pending demand.'
                elif r["enabled_seats"]:
                    msg = "All enabled seats are assigned. Additional assignments would require capacity to be released or added."
                else:
                    msg = "No seats are enabled for this product."
                callout(fmt(r["product"]) + ("   /   "+fmt(r["snapshot_date"]) if len(snapshots)>1 else ""),msg)
        else:
            note("No current inventory is available.")
    elif cfg.template in ("executive_summary", "complete_report"):
        page("Executive Summary", f"{product}    /    Copilot D90 through {dates.get('Copilot Usage D90','N/A')}")
        m = metrics.get
        if metrics:
            cards = [
                ("Copilot adoption",pct(m("Copilot adoption rate")),
                 f'{fmt(m("Active Copilot users"))} active / {fmt(m("Reported Copilot users"))} reported'),
                ("Prompts submitted",fmt(m("Total prompts")),"90-day report"),
                ("Active user-days",fmt(m("Total active days")),"Across reported users")]
            story.append(Table([[[p(a,10,W,True),p(b,22,W,True,6),p(c,9,W,gap=5)]
                                 for a,b,c in cards]],colWidths=[180]*3,spaceBefore=14,style=[
                ("BACKGROUND",(0,0),(-1,-1),N),("LEFTPADDING",(0,0),(-1,-1),12),
                ("TOPPADDING",(0,0),(-1,-1),12),("BOTTOMPADDING",(0,0),(-1,-1),12)]))
        seen = [r for r in trend if r["active_users"] is not None]
        if seen:
            heading("Daily active Copilot users")
            if cfg.include_charts:
                story.append(daily(trend,"active_users"))
            best = max(seen,key=lambda x:x["active_users"])
            note(f'Peak of {fmt(best["active_users"])} on {fmt(best["report_date"])} across {len(seen)} recorded days.'
                 + (" Grey bars mark weekends." if cfg.include_charts else ""))
        if metrics:
            note(f'Work chat prompts   {fmt(m("Work chat prompts"))}      /      Web chat prompts   {fmt(m("Web chat prompts"))}')
        for day in sorted({r["snapshot_date"] for r in inventory},reverse=True):
            rows = [r for r in inventory if r["snapshot_date"]==day]
            heading("License capacity   /   "+fmt(day))
            story.append(grid(["Product","Enabled","Assigned","Free","Excess","Allocated"],
                [[r["product"],r["enabled_seats"],r["assigned_seats"],r["available_seats"],
                  r["overallocated_seats"],pct(r["allocation_percent"])] for r in rows],
                [202,65,69,57,64,83]))
            facts = []
            for r in sorted(rows,key=lambda x:(-x["overallocated_seats"],x["available_seats"])):
                name = fmt(r["product"])
                if r["overallocated_seats"]:
                    facts.append(f'{name} exceeds capacity by {r["overallocated_seats"]}.')
                elif r["available_seats"]:
                    facts.append(f'{name} has {r["available_seats"]} free seats.')
                elif r["enabled_seats"]:
                    facts.append(f'{name} is fully assigned.')
            if facts:
                callout("Capacity by product"," ".join(facts))
    elif "copilot_summary" in sections or "license_inventory" in sections:
        page("Copilot adoption and license capacity" if cfg.template == "complete_report"
             else report.report_title, f"{product}    /    {cfg.period_code}")
        if "copilot_summary" in sections:
            note("Copilot summary through " + dates.get("Copilot Usage D90", "N/A"))
            m = metrics.get
            cards = [
                ("Copilot adoption", pct(m("Copilot adoption rate")),
                 f'{fmt(m("Active Copilot users"))} active / {fmt(m("Reported Copilot users"))} reported'),
                ("Prompts submitted", fmt(m("Total prompts")), "D90 aggregate"),
                ("Active user-days", fmt(m("Total active days")), "Across the D90 period"),
            ]
            story.append(Table([[
                [p(a, 10, W, True), p(b, 23, W, True, 7), p(c, 9, W, gap=7)]
                for a, b, c in cards
            ]], colWidths=[180]*3, spaceBefore=15, style=[
                ("BACKGROUND", (0, 0), (-1, -1), N),
                ("LEFTPADDING", (0, 0), (-1, -1), 13),
                ("TOPPADDING", (0, 0), (-1, -1), 15),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 15),
            ]))
            plot("active_users", "Daily active Copilot users")
            if cfg.template == "complete_report" and trend:
                seen = [r for r in trend if r["active_users"] is not None]
                if seen:
                    best = max(seen, key=lambda r: r["active_users"])
                    note(f'Highest observed daily count     /     {fmt(best["active_users"])} active users on {fmt(best["report_date"])}')
            if "application_activity" not in sections:
                note(f'Work chat prompts  {fmt(m("Work chat prompts"))}     /     Web chat prompts  {fmt(m("Web chat prompts"))}')
        if "license_inventory" in sections:
            heading("License allocation   /   " + dates.get("License Inventory", "N/A"))
            if inventory:
                story.append(grid(
                    ["Product", "Enabled", "Assigned", "Free", "Excess", "Allocated"],
                    [[r["product"], r["enabled_seats"], r["assigned_seats"],
                      r["available_seats"], r["overallocated_seats"],
                      pct(r["allocation_percent"])] for r in inventory],
                    [202, 65, 69, 57, 64, 83]))
                for r in inventory:
                    if r["overallocated_seats"]:
                        callout("Assignments exceed capacity",
                                f'{fmt(r["product"])} has {r["assigned_seats"]} assignments for '
                                f'{r["enabled_seats"]} enabled seats. Spare seats in another product '
                                'may have different eligibility rules.')
            else:
                note("No current inventory available.")


    if "application_activity" in sections and cfg.template != "executive_summary":
        page("Copilot activity by application",
             "Organization-wide activity    /    " + dates.get("Copilot Usage D90", "N/A"))
        apps = sections["application_activity"]
        pairs = [(fmt(r["application"]).title().replace("Powerpoint", "PowerPoint").replace("Onenote","OneNote"), r["observed_active_users"]) for r in apps]
        ranked = sorted([(a,v) for a,v in pairs if v is not None], key=lambda x:-x[1])
        if ranked and cfg.include_charts and len(ranked) <= 16:
            heading("Observed active users")
            peak = max(1, ranked[0][1])
            for name, count in ranked:
                bar = Drawing(280, 11)
                bar.add(Rect(0, 0, 280, 8, fillColor=F, strokeColor=None))
                bar.add(Rect(0, 0, 280*count/peak, 8, fillColor=T, strokeColor=None))
                story.append(Table([[p(name), bar, p(fmt(count), bold=True, align=2)]],
                                   colWidths=[196, 294, 50], spaceBefore=3))
            missing = [a for a,v in pairs if v is None]
            if missing:
                note("Unavailable or suppressed — " + ", ".join(missing))
        elif pairs:
            story.append(grid(["Application", "Observed active users"], pairs,[350,190]))
        else:
            note("No released application counts.")
        note("Users may appear in multiple applications. Teams Copilot activity does not measure Teams Premium usage.")
        plot("prompts_submitted", "Prompts submitted per day")
        if cfg.template != "complete_report":
            note(f'Work chat prompts  {fmt(metrics.get("Work chat prompts"))}     /     Web chat prompts  {fmt(metrics.get("Web chat prompts"))}')

    total = metrics.get("Total prompts")
    if total is not None and len(trend) == 90 and (cfg.template not in ("executive_summary","complete_report") or dates.get("Copilot Usage D90")==fmt(trend[-1]["report_date"])) and all(
        r["prompts_submitted"] is not None and
        r["report_date"] == trend[0]["report_date"] + timedelta(days=i)
        for i,r in enumerate(trend)
    ):
        daily_sum = sum(r["prompts_submitted"] for r in trend)
        if daily_sum != total:
            callout("Prompt totals differ",
                    f"The D90 summary reports {total:,} prompts. The daily records total "
                    f"{daily_sum:,}, a difference of {abs(total-daily_sum):,}. "
                    "The available data does not explain the difference.")

    if seats or teams or history:
        if is_teams and (teams or history or seats):
            page("Product history", "Verified inventory observations")
        elif not story or cfg.template in ("complete_report","seat_optimization"):
            page("License history by product", f"{product}    /    {cfg.period_code}")
        if seats:
            heading("Available seats across recorded dates")
            story.append(grid(
                ["Product","Days seen","Low","High","Change","Days over"],
                [[r["product"],f'{r["observed_days"]} / {r["requested_days"]}',
                  r["minimum_available_seats"], r["maximum_available_seats"],
                  r["capacity_change"], r["overallocation_days"]] for r in seats],
                [204,77,49,49,74,87]))
            note("Change compares the first and last observed free seats. Days over counts snapshots above capacity.")
            if cfg.template == "seat_optimization":
                heading("What the snapshots show")
                for r in seats:
                    n = r["observed_days"]
                    if not n:
                        continue
                    low, high = r["minimum_available_seats"], r["maximum_available_seats"]
                    over = r["overallocation_days"]
                    records = sorted([x for x in history if x["product"]==r["product"]],key=lambda x:x["snapshot_date"])
                    if over:
                        msg = f"Assignments exceeded capacity on {over} of {n} recorded days."
                    elif low is not None and low>0:
                        msg = f"At least {low} seats were free on each of the {n} recorded days."
                    elif len(records)==n and any(x["available_seats"]==0 for x in records):
                        full = [x for x in records if x["available_seats"]==0]
                        msg = f"No seats were free on {len(full)} of {n} recorded days. First observed on {fmt(full[0]['snapshot_date'])}."
                    else:
                        msg = f"Free seats ranged from {fmt(low)} to {fmt(high)} across {n} recorded days."
                    story.append(p(fmt(r["product"]),10,N,True,10,True))
                    note(msg)
        if history:
            heading("Daily allocation by product")
            names = list(dict.fromkeys(r["product"] for r in history))
            snapshots = {(r["snapshot_date"],r["product"]):r for r in history}
            days = sorted({day for day,_ in snapshots})
            for start in range(0,len(names),3):
                group = names[start:start+3]
                def cell(day,name):
                    r = snapshots.get((day,name))
                    if not r:
                        return "N/A"
                    return f'{r["assigned_seats"]} / {r["enabled_seats"]}   {pct(r["allocation_percent"])}'
                story.append(grid(["Date",*group],
                    [[day,*[cell(day,n) for n in group]] for day in days],
                    [96]+[444/len(group)]*len(group), dense=True))
            note("Each cell shows assigned / enabled seats and allocation. Missing snapshots are excluded.")
        if teams:
            heading("Teams Premium across supported products")
            story.append(grid(
                ["Date","Enabled","Assigned","Free","Excess","Rate","Products"],
                [[r["snapshot_date"],r["enabled_seats"],r["assigned_seats"],
                  r["available_seats"],r["overallocated_seats"],
                  pct(r["allocation_percent"]),r["product_count"]] for r in teams],
                [104,74,78,63,66,75,80],dense=True))
        if any(not r["coverage_complete"] for r in seats):
            callout("Partial inventory coverage",
                    "Recorded minimums apply only to observed dates. They cannot establish continuous spare capacity.")

    if cfg.template == "users_departments":
        adoption = sections.get("department_adoption", [])
        assignments = sections.get("department_licenses", [])
        names = {"Microsoft_365_Copilot":"Microsoft 365 Copilot",
                 "Microsoft_Teams_Premium":"Microsoft Teams Premium",
                 "Teams_Premium_(for_Departments)":"Teams Premium for Departments"}
        def label(r):
            return names.get(r["product"], fmt(r["product"]))
        def dept(r):
            return str(r["department"]).title().replace(" Ai ", " AI ").replace("Revops","RevOps")
        def total(rows, key):
            if not rows or any(r[key] is None for r in rows):
                return None
            return sum(r[key] for r in rows)
        def rate(r):
            return r["adoption_percent"] if r["active_users"] is not None and (r["reported_users"] or 0)>0 else None
        def bars(rows, value, percent=False):
            if not cfg.include_charts:
                return
            known = sorted([r for r in rows if value(r) is not None],
                           key=lambda r:-value(r))[:6]
            if not known or value(known[0]) <= 0:
                return
            peak = 100 if percent else value(known[0])
            for r in known:
                v = value(r)
                chart = Drawing(238,13)
                chart.add(Rect(0,1,238,10,fillColor=F,strokeColor=None))
                chart.add(Rect(0,1,238*v/peak,10,fillColor=T,strokeColor=None))
                story.append(Table([[p(dept(r),10),chart,p(pct(v) if percent else fmt(v),10,N,True,align=2)]],
                                   colWidths=[212,252,76]))
        page("Users & Departments", f"{product}    /    {cfg.period_code}    /    Released department data")
        groups = {}
        for r in assignments:
            groups.setdefault((label(r),r["snapshot_date"]),[]).append(r)
        counts = [
            ("Departments shown", len({r["department"] for r in [*adoption,*assignments]})),
            ("Reported Copilot users",total(adoption,"reported_users")),
            ("License records",len(assignments)),
        ]
        story.append(Table([[[p(a,10,W,True),p(fmt(v),23,W,True,7)] for a,v in counts]],
            colWidths=[180]*3, spaceBefore=16, style=[
            ("BACKGROUND",(0,0),(-1,-1),N),("TOPPADDING",(0,0),(-1,-1),14),
            ("BOTTOMPADDING",(0,0),(-1,-1),14),("LEFTPADDING",(0,0),(-1,-1),12)]))
        note("Each license record covers one department and product on a snapshot date. A department can appear in several records.")
        if adoption:
            heading("Copilot adoption")
            note(f"Report refreshed {dates.get('Department Adoption','N/A')}    /    {len(adoption)} departments with reported users")
            story.append(grid(["Department","Reported users","Active users","Adoption"],
                [[dept(r),r["reported_users"],r["active_users"],pct(rate(r))] for r in adoption],
                [212,120,110,98]))
            if cfg.include_charts and any((rate(r) or 0)>0 for r in adoption):
                heading("Adoption by department")
                bars(adoption,rate,True)
            if any(rate(r) is None for r in adoption):
                callout("Reading the adoption figures",
                        "N/A means the rate is unavailable. Reported users alone cannot establish how many people used Copilot.")
        if groups:
            heading("License assignments by product")
            story.append(grid(["Product","Snapshot","Records","Assigned"],
                [[name,day,len(rows),total(rows,"assigned_seats")] for (name,day),rows in sorted(groups.items())],
                [251,109,90,90],2))
            note("These totals cover the departments shown here. Organization inventory can include additional assignments.")
            for (name,day),rows in sorted(groups.items()):
                if total(rows,"assigned_seats")==0:
                    callout(name, f"All {len(rows)} released records on {fmt(day)} show zero assignments. Other departments may be absent or suppressed.")
            if cfg.product in ("all","teams_premium") and not any("for departments" in name.lower() for name,day in groups):
                note("Teams Premium for Departments has no released records in this selection.")
            page("Department license distribution","Assignment rate = assigned seats divided by directory users in the department.")
            for (name,day),rows in sorted(groups.items()):
                heading(name)
                note(f"{fmt(day)}    /    {len(rows)} released records")
                if cfg.include_charts and any((r["assigned_seats"] or 0)>0 for r in rows):
                    note("Assigned seats    /    Up to six departments with positive assignments")
                    bars([r for r in rows if (r["assigned_seats"] or 0)>0],lambda r:r["assigned_seats"])
                story.append(grid(["Department","Directory users","Assigned seats","Assignment rate"],
                    [[dept(r),r["directory_users"],r["assigned_seats"],pct(r["assignment_percent"])]
                     for r in sorted(rows,key=lambda r:(-(r["assigned_seats"] or 0),dept(r)))],
                     [211,108,105,116]))
            callout("Comparing the two rates",
                    "Assignment measures license allocation. Adoption measures use among reported Copilot users. The populations and reporting dates can differ.")
    elif "department_licenses" in sections or "department_adoption" in sections:
        page("Department license distribution" if is_teams else "Department adoption and allocation", f"{product}    /    Approved department aggregates")
        if "department_adoption" in sections:
            heading("Copilot adoption   /   "+dates.get("Department Adoption","N/A"))
            rows = sections["department_adoption"]
            if cfg.include_charts and cfg.template == "users_departments":
                for r in rows:
                    v = r["adoption_percent"]
                    if v is not None:
                        bar = Drawing(245,11)
                        bar.add(Rect(0,0,245*v/100,8,fillColor=T,strokeColor=None))
                        story.append(Table([[p(fmt(r["department"])),bar,p(pct(v),align=2)]],colWidths=[210,260,70]))
            if rows:
                story.append(grid(["Department","Reported users","Active users","Adoption"],
                    [[r["department"],r["reported_users"],r["active_users"],
                      pct(r["adoption_percent"])] for r in rows],[212,120,110,98]))
            note("Adoption uses reported Copilot users. Missing or suppressed counts cannot establish an adoption rate.")
        rows = sections.get("department_licenses",[])
        if rows:
            if is_teams and cfg.include_charts:
                active = [r for r in rows if r["assigned_seats"] > 0]
                if active:
                    heading("Largest reported assignments")
                    top = sorted(active, key=lambda r:-r["assigned_seats"])[:6]
                    for r in top:
                        bar = Drawing(160,10)
                        bar.add(Rect(0,0,160*r["assigned_seats"]/top[0]["assigned_seats"],8,fillColor=T,strokeColor=None))
                        label = fmt(r["department"]) + " / " + fmt(r["product"])
                        story.append(Table([[p(label,9),bar,p(fmt(r["assigned_seats"]),align=2)]],colWidths=[310,175,55]))
                else:
                    note("All released rows show zero assignments. Other departments may be absent or suppressed.")
            if cfg.template=="complete_report":
                for name in dict.fromkeys(r["product"] for r in rows):
                    group = [r for r in rows if r["product"]==name]
                    if len({r["snapshot_date"] for r in group})==1 and all(r["assigned_seats"] is not None for r in group):
                        n = sum(r["assigned_seats"] for r in group)
                        note(f'{fmt(name)}    /    {n} assignments across {len(group)} released department records.')
            heading("License assignments")
            story.append(grid(["Department","Product","Snapshot","Directory","Assigned","Rate"],
                [[r["department"],r["product"],r["snapshot_date"],r["directory_users"],
                  r["assigned_seats"],pct(r["assignment_percent"])] for r in rows],
                [130,141,85,62,62,60],2))
            callout("Reading department results",
                    "Assignment rates use directory users. Only released groups appear here, so totals may differ from inventory.")

    if is_teams and cfg.include_recommendations and not sections.get("recommendations"):
        note("No recommendations were included for this selection.")
    if cfg.template in ("executive_summary","complete_report") and cfg.include_recommendations and not sections.get("recommendations"):
        note("No recommendations were supplied for this export.")
    if cfg.include_recommendations and sections.get("recommendations"):
        if cfg.template in ("executive_summary","complete_report"):
            page("Recommended actions","Approved recommendations in priority order")
        else:
            heading("Recommended actions")
        actions = sections["recommendations"]
        if cfg.template in ("executive_summary","complete_report"):
            actions = sorted(actions,key=lambda x:{"high":0,"medium":1,"low":2}.get(x["priority"],3))
        for r in actions:
            story.append(p(f'{r["priority"].upper()}   /   {r["title"]}',11,T,True,12,True))
            note(f'{fmt(r["category"])}   /   {fmt(r["product"])}')
            note(r["rationale"])
            story.append(p(r["recommended_action"],gap=6))

    for sec in report.sections:
        if not sec.data_available and (sec.section_id != "recommendations" or (cfg.include_recommendations and cfg.template not in ("executive_summary","complete_report","teams_premium"))):
            note(f"{sec.title} — no released data.")
    if cfg.include_methodology and cfg.template=="complete_report" and report.datasets:
        page("Reporting coverage","Data sources and definitions")
        story.append(grid(["Dataset","Latest date","Observed days"],
            [[d.dataset_name,d.latest_data_date,getattr(d,"observed_days",None)] for d in report.datasets],
            [310,125,105]))
        heading("How to read the figures")
        for line in dict.fromkeys(report.source_limitations):
            note(line)
        note("The following daily records show individual dates. The same user can appear on several days." if trend else "Daily records are unavailable.")
    elif cfg.include_methodology and cfg.template == "executive_summary":
        note("D90 totals and daily observations come from separate Graph reports. Assignments measure allocation.")
    elif cfg.include_methodology:
        notes = []
        if trend:
            notes.append("Graph reports D90 totals separately from daily activity.")
        if inventory or history or teams:
            notes.append("Seat assignments measure allocation, not usage.")
        if "department_licenses" in sections:
            notes.append("Directory counts do not establish headcount.")
        if notes:
            story.append(p("Methodology    " + " ".join(notes),8.5,G,gap=10))
        for line in dict.fromkeys(report.source_limitations):
            if any(word in line.lower() for word in ("failed","invalid","delay","exception","mismatch","authorization")):
                story.append(p(line,8,G,gap=4))
    for i in range(0,0 if cfg.template == "executive_summary" else len(trend),45):
        chunk = trend[i:i+45]
        page("Copilot daily records",f'{fmt(chunk[0]["report_date"])} – {fmt(chunk[-1]["report_date"])}')
        story.append(grid(["Date","Active users","Adoption","Prompts","Prompts per active user"],
            [[r["report_date"],r["active_users"],pct(r["adoption_rate"]),
              r["prompts_submitted"],r["engagement_intensity"]] for r in chunk],
            [102,96,91,94,157],dense=True))
        note("Users may appear on multiple days. Prompt intensity does not measure individual productivity.")

    if not story:
        raise ValueError("No printable report sections.")
    total_pages = 0
    def frame(c,doc):
        c.saveState()

        c.setFillColor(T)
        c.rect(40,820,4,13,fill=1,stroke=0)
        c.setFont(B,11)
        c.drawString(51,822,"INFOCEPTS    /    AI Usage Pulse")
        c.setFont(R,9)
        c.setFillColor(G)
        c.drawRightString(580,822,report.report_title)
        c.setStrokeColor(HexColor("#DAE5E8"))
        c.line(40,807,580,807)
        c.line(40,47,580,47)
        c.setFont(R,8)
        c.drawString(40,27,f"Internal use   /   {stamp:%d %b %Y, %H:%M IST}   /   N/A = unavailable or suppressed")
        c.drawRightString(580,27,f"{doc.page:02}   /   {total_pages:02}")
        c.restoreState()

    for _ in range(2):
        buf = BytesIO()
        doc = SimpleDocTemplate(buf,pagesize=(620,860),leftMargin=34,rightMargin=34,
                                topMargin=64,bottomMargin=54,title=report.report_title,author="Infocepts")
        def bookmark(flow):
            if isinstance(flow, Paragraph) and flow.style.fontSize == 23:
                key = f"page-{doc.page}"
                doc.canv.bookmarkPage(key)
                doc.canv.addOutlineEntry(flow.getPlainText() + f"  /  {doc.page}",key)
        doc.afterFlowable = bookmark
        doc.build(deepcopy(story),onFirstPage=frame,onLaterPages=frame)
        total_pages = doc.page
    return buf.getvalue()
