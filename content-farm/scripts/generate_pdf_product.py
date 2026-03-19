#!/usr/bin/env python3
"""
generate_pdf_product.py — PDF Digital Product Generator
Generates "7 Refeições Rápidas e Saudáveis para Quem Não Tem Tempo"
using reportlab. Output: /opt/content-farm/products/7_refeicoes_rapidas.pdf

Usage:
  python3 generate_pdf_product.py
  python3 generate_pdf_product.py --output /custom/path/product.pdf
"""

import argparse
import os
from pathlib import Path

# ---------------------------------------------------------------------------
# Content — 7 recipes in PT-PT
# ---------------------------------------------------------------------------
RECIPES = [
    {
        "id": 1,
        "name": "Ovos Mexidos com Espinafres e Torrada de Centeio",
        "prep": (
            "Aquece uma frigideira antiaderente com um fio de azeite. "
            "Deita os espinafres frescos e salteias 1 minuto. Partes 3 ovos "
            "e mexes em lume médio durante 2 minutos. Temperás com sal, "
            "pimenta e noz-moscada. Serves com 1 fatia de pão de centeio tostado."
        ),
        "ingredients": [
            "3 ovos",
            "1 punhado de espinafres frescos",
            "1 fatia de pão de centeio",
            "Azeite extra-virgem",
            "Sal, pimenta e noz-moscada a gosto",
        ],
        "macros": {
            "calorias": "~380 kcal",
            "proteína": "~24g",
            "hidratos": "~28g",
            "gordura": "~18g",
        },
        "tempo": "5 minutos",
        "emoji": "🍳",
    },
    {
        "id": 2,
        "name": "Wrap de Frango Grelhado com Iogurte de Ervas",
        "prep": (
            "Cortás o frango grelhado (pode ser de véspera ou de compra) "
            "em tiras finas. Misturas 2 colheres de iogurte grego natural com "
            "salsa picada, alho em pó e sumo de limão. Barra a mistura na "
            "tortilha de trigo integral, adicionas o frango, alface, tomate "
            "cherry cortado e enrolas."
        ),
        "ingredients": [
            "1 peito de frango grelhado (150g)",
            "1 tortilha de trigo integral",
            "2 colheres de sopa de iogurte grego natural",
            "Salsa fresca picada",
            "Alface, tomate cherry",
            "Alho em pó, sal, sumo de limão",
        ],
        "macros": {
            "calorias": "~420 kcal",
            "proteína": "~38g",
            "hidratos": "~35g",
            "gordura": "~9g",
        },
        "tempo": "5 minutos (com frango pré-cozinhado)",
        "emoji": "🌯",
    },
    {
        "id": 3,
        "name": "Salmão no Forno com Legumes em Folha de Alumínio",
        "prep": (
            "Pré-aqueces o forno a 200°C. Colocas um filete de salmão "
            "numa folha de alumínio com abobrinha fatiada, cherry tomatoes "
            "e azeitonas. Rêgas com azeite, sumo de limão, sal e endro. "
            "Fechas a folha e levas ao forno 12 minutos. Prontos — e a louça "
            "é mínima."
        ),
        "ingredients": [
            "1 filete de salmão (150-180g)",
            "½ abobrinha fatiada",
            "Tomates cherry",
            "Azeite extra-virgem",
            "Sumo de ½ limão",
            "Endro seco, sal e pimenta",
        ],
        "macros": {
            "calorias": "~350 kcal",
            "proteína": "~32g",
            "hidratos": "~8g",
            "gordura": "~20g",
        },
        "tempo": "3 min preparação + 12 min forno",
        "emoji": "🐟",
    },
    {
        "id": 4,
        "name": "Sopa Expresso de Lentilhas Vermelhas",
        "prep": (
            "Refoga cebola picada e alho com azeite numa panela 2 minutos. "
            "Juntás as lentilhas lavadas, caldo de legumes e caril em pó. "
            "Cobres e cozinhas em lume médio 12 minutos, mexendo a meio. "
            "Trituras com varinha e serves. Podes guardar 3 dias no frigorífico "
            "— fica melhor no dia seguinte."
        ),
        "ingredients": [
            "150g de lentilhas vermelhas",
            "500ml de caldo de legumes",
            "½ cebola",
            "2 dentes de alho",
            "1 colher de chá de caril em pó",
            "Azeite, sal, sumo de limão",
        ],
        "macros": {
            "calorias": "~310 kcal",
            "proteína": "~20g",
            "hidratos": "~48g",
            "gordura": "~5g",
        },
        "tempo": "15 minutos",
        "emoji": "🍲",
    },
    {
        "id": 5,
        "name": "Bowl de Atum com Arroz de Couve-Flor",
        "prep": (
            "Picas a couve-flor crua até ficar com textura de grão. "
            "Salteia 2 minutos no azeite com alho. Escorres uma lata de atum "
            "em água. Montas o bowl: base de couve-flor, atum, abacate fatiado, "
            "pepino e molho de soja. Polvilhás com sésamo torrado."
        ),
        "ingredients": [
            "½ couve-flor pequena",
            "1 lata de atum em água (120g)",
            "½ abacate",
            "½ pepino",
            "Molho de soja (tamari)",
            "Sésamo torrado, azeite, alho",
        ],
        "macros": {
            "calorias": "~380 kcal",
            "proteína": "~30g",
            "hidratos": "~15g",
            "gordura": "~22g",
        },
        "tempo": "5 minutos",
        "emoji": "🥗",
    },
    {
        "id": 6,
        "name": "Panquecas Proteicas de Aveia e Banana",
        "prep": (
            "Esmagas 1 banana madura num prato. Misturas com 60g de aveia, "
            "2 ovos e 1 pitada de canela. Bates levemente. Cozinhas "
            "colheradas da massa numa frigideira antiaderente untada, 2 min "
            "de cada lado. Serves com iogurte grego e frutos vermelhos."
        ),
        "ingredients": [
            "1 banana madura",
            "60g de flocos de aveia",
            "2 ovos",
            "1 pitada de canela",
            "Iogurte grego e frutos vermelhos para servir",
        ],
        "macros": {
            "calorias": "~360 kcal",
            "proteína": "~18g",
            "hidratos": "~52g",
            "gordura": "~9g",
        },
        "tempo": "5 minutos",
        "emoji": "🥞",
    },
    {
        "id": 7,
        "name": "Esparguete de Abobrinha com Molho de Amendoim",
        "prep": (
            "Usa um espiralizador (ou descascador de legumes) para fazer "
            "esparguete de abobrinha — não precisas de cozinhar. "
            "Mistura 2 colheres de manteiga de amendoim natural, molho de soja, "
            "gengibre ralado, alho e sumo de lima com 2 colheres de água "
            "quente até ficares com molho liso. Deitas sobre a abobrinha "
            "e serves com amendoins tostados."
        ),
        "ingredients": [
            "2 abobrinhas médias",
            "2 colheres de sopa de manteiga de amendoim natural",
            "Molho de soja, gengibre, alho, sumo de lima",
            "Amendoins tostados para finalizar",
            "Coentros frescos (opcional)",
        ],
        "macros": {
            "calorias": "~290 kcal",
            "proteína": "~12g",
            "hidratos": "~18g",
            "gordura": "~20g",
        },
        "tempo": "5 minutos",
        "emoji": "🥜",
    },
]

MID_TICKET_PRODUCT = {
    "name": "Plano de 30 Dias — Alimentação Real",
    "price": "€39",
    "url": "yourdomain.pt/programa",
    "description": (
        "30 planos diários completos, lista de compras semanal, "
        "guia de meal prep e estratégias para comer fora de casa."
    ),
}


# ---------------------------------------------------------------------------
# PDF Generation
# ---------------------------------------------------------------------------
def build_pdf(output_path: str) -> str:
    try:
        from reportlab.lib import colors
        from reportlab.lib.pagesizes import A4
        from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
        from reportlab.lib.units import cm
        from reportlab.platypus import (
            HRFlowable,
            ListFlowable,
            ListItem,
            PageBreak,
            Paragraph,
            SimpleDocTemplate,
            Spacer,
            Table,
            TableStyle,
        )
        from reportlab.lib.enums import TA_CENTER, TA_LEFT
    except ImportError:
        raise ImportError("reportlab not installed. Run: pip3 install reportlab")

    Path(output_path).parent.mkdir(parents=True, exist_ok=True)
    doc = SimpleDocTemplate(
        output_path,
        pagesize=A4,
        leftMargin=2 * cm,
        rightMargin=2 * cm,
        topMargin=2 * cm,
        bottomMargin=2 * cm,
    )

    # ── Colour palette ────────────────────────────────────────────────────
    C_BG = colors.HexColor("#0f0f1a")
    C_ACCENT = colors.HexColor("#7c3aed")
    C_GREEN = colors.HexColor("#10b981")
    C_TEXT = colors.HexColor("#1e293b")
    C_MUTED = colors.HexColor("#64748b")
    C_LIGHT = colors.HexColor("#f8fafc")
    C_WHITE = colors.white

    # ── Styles ────────────────────────────────────────────────────────────
    styles = getSampleStyleSheet()

    def style(name, **kw):
        return ParagraphStyle(name, **kw)

    s_title = style("Title",
        fontSize=28, textColor=C_WHITE, fontName="Helvetica-Bold",
        alignment=TA_CENTER, spaceAfter=6, leading=34)
    s_subtitle = style("Subtitle",
        fontSize=14, textColor=colors.HexColor("#a78bfa"),
        fontName="Helvetica", alignment=TA_CENTER, spaceAfter=4)
    s_tagline = style("Tagline",
        fontSize=11, textColor=colors.HexColor("#94a3b8"),
        fontName="Helvetica", alignment=TA_CENTER, spaceAfter=20)
    s_recipe_num = style("RecipeNum",
        fontSize=11, textColor=C_ACCENT, fontName="Helvetica-Bold",
        spaceAfter=2)
    s_recipe_name = style("RecipeName",
        fontSize=18, textColor=C_TEXT, fontName="Helvetica-Bold",
        spaceAfter=8, leading=22)
    s_section_label = style("SectionLabel",
        fontSize=9, textColor=C_MUTED, fontName="Helvetica-Bold",
        spaceAfter=4, spaceBefore=10)
    s_body = style("Body",
        fontSize=10, textColor=C_TEXT, fontName="Helvetica",
        spaceAfter=6, leading=15)
    s_ingredient = style("Ingredient",
        fontSize=10, textColor=C_TEXT, fontName="Helvetica",
        spaceAfter=3, leading=14)
    s_macro_label = style("MacroLabel",
        fontSize=8, textColor=C_MUTED, fontName="Helvetica-Bold",
        alignment=TA_CENTER)
    s_macro_value = style("MacroValue",
        fontSize=11, textColor=C_ACCENT, fontName="Helvetica-Bold",
        alignment=TA_CENTER)
    s_cta_title = style("CTATitle",
        fontSize=20, textColor=C_WHITE, fontName="Helvetica-Bold",
        alignment=TA_CENTER, spaceAfter=8, leading=24)
    s_cta_body = style("CTABody",
        fontSize=11, textColor=colors.HexColor("#cbd5e1"),
        fontName="Helvetica", alignment=TA_CENTER, spaceAfter=12, leading=16)
    s_cta_url = style("CTAUrl",
        fontSize=13, textColor=colors.HexColor("#a78bfa"),
        fontName="Helvetica-Bold", alignment=TA_CENTER, spaceAfter=4)
    s_page_num = style("PageNum",
        fontSize=8, textColor=C_MUTED, fontName="Helvetica",
        alignment=TA_CENTER)

    story = []

    # ── COVER PAGE ─────────────────────────────────────────────────────────
    # Dark cover via coloured table background
    cover_content = [
        [Paragraph("🥗", style("Emoji", fontSize=48, alignment=TA_CENTER, spaceAfter=12))],
        [Paragraph("7 Refeições Rápidas<br/>e Saudáveis", s_title)],
        [Paragraph("para Quem Não Tem Tempo", s_subtitle)],
        [Spacer(1, 0.4 * cm)],
        [Paragraph(
            "Receitas prontas em 5 minutos · Ingredientes simples · Macros incluídas",
            s_tagline
        )],
    ]
    cover_table = Table(cover_content, colWidths=[16.5 * cm])
    cover_table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), C_BG),
        ("ROUNDEDCORNERS", [12]),
        ("TOPPADDING", (0, 0), (-1, -1), 30),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 30),
        ("LEFTPADDING", (0, 0), (-1, -1), 24),
        ("RIGHTPADDING", (0, 0), (-1, -1), 24),
    ]))
    story.append(cover_table)
    story.append(Spacer(1, 0.8 * cm))

    # Intro text
    story.append(Paragraph(
        "Este guia foi criado para pessoas que querem comer bem mas não têm horas para "
        "passar na cozinha. Cada receita leva no máximo 5 minutos de preparação activa, "
        "usa ingredientes fáceis de encontrar em qualquer supermercado português, "
        "e tem as macros calculadas para saberes exactamente o que estás a comer.",
        s_body
    ))
    story.append(Spacer(1, 0.3 * cm))
    story.append(HRFlowable(width="100%", thickness=1, color=colors.HexColor("#e2e8f0")))
    story.append(Spacer(1, 0.3 * cm))

    # ── RECIPES ────────────────────────────────────────────────────────────
    for recipe in RECIPES:
        story.append(PageBreak())

        # Recipe header
        story.append(Paragraph(f"Receita {recipe['id']} de 7  {recipe['emoji']}", s_recipe_num))
        story.append(Paragraph(recipe["name"], s_recipe_name))

        # Time badge
        time_table = Table(
            [[Paragraph(f"⏱ {recipe['tempo']}", style(
                "TimeBadge", fontSize=10, textColor=C_GREEN,
                fontName="Helvetica-Bold"
            ))]],
            colWidths=[6 * cm]
        )
        time_table.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#f0fdf4")),
            ("ROUNDEDCORNERS", [6]),
            ("TOPPADDING", (0, 0), (-1, -1), 6),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
            ("LEFTPADDING", (0, 0), (-1, -1), 10),
        ]))
        story.append(time_table)
        story.append(Spacer(1, 0.4 * cm))

        # Preparation
        story.append(Paragraph("COMO FAZER", s_section_label))
        story.append(Paragraph(recipe["prep"], s_body))
        story.append(Spacer(1, 0.3 * cm))

        # Ingredients
        story.append(Paragraph("INGREDIENTES", s_section_label))
        for ing in recipe["ingredients"]:
            story.append(Paragraph(f"• {ing}", s_ingredient))
        story.append(Spacer(1, 0.4 * cm))

        # Macros table
        story.append(Paragraph("MACROS (ESTIMATIVA)", s_section_label))
        macro_keys = list(recipe["macros"].keys())
        macro_vals = list(recipe["macros"].values())
        macros_table = Table(
            [
                [Paragraph(k.upper(), s_macro_label) for k in macro_keys],
                [Paragraph(v, s_macro_value) for v in macro_vals],
            ],
            colWidths=[4 * cm] * len(macro_keys),
        )
        macros_table.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#f8f7ff")),
            ("ROUNDEDCORNERS", [8]),
            ("TOPPADDING", (0, 0), (-1, -1), 10),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 10),
            ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#e9d5ff")),
            ("LINEBELOW", (0, 0), (-1, 0), 0.5, colors.HexColor("#e9d5ff")),
        ]))
        story.append(macros_table)
        story.append(Spacer(1, 0.4 * cm))
        story.append(HRFlowable(width="100%", thickness=0.5, color=colors.HexColor("#e2e8f0")))

    # ── UPSELL / CTA PAGE ──────────────────────────────────────────────────
    story.append(PageBreak())

    cta_content = [
        [Paragraph("Queres ir mais longe?", s_cta_title)],
        [Spacer(1, 0.3 * cm)],
        [Paragraph(
            f"Agora que tens 7 receitas no bolso, imagina ter um plano "
            f"completo de 30 dias. Sem pensar no que comer — só seguires.",
            s_cta_body
        )],
        [Spacer(1, 0.2 * cm)],
        [Paragraph(f"✓  {MID_TICKET_PRODUCT['description']}", s_cta_body)],
        [Spacer(1, 0.4 * cm)],
        [Paragraph(f"{MID_TICKET_PRODUCT['name']}", style(
            "MidName", fontSize=16, textColor=C_WHITE,
            fontName="Helvetica-Bold", alignment=TA_CENTER, spaceAfter=6
        ))],
        [Paragraph(MID_TICKET_PRODUCT["price"], style(
            "MidPrice", fontSize=28, textColor=colors.HexColor("#a78bfa"),
            fontName="Helvetica-Bold", alignment=TA_CENTER, spaceAfter=8
        ))],
        [Paragraph(MID_TICKET_PRODUCT["url"], s_cta_url)],
    ]
    cta_table = Table(cta_content, colWidths=[16.5 * cm])
    cta_table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), C_BG),
        ("ROUNDEDCORNERS", [12]),
        ("TOPPADDING", (0, 0), (-1, -1), 20),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 20),
        ("LEFTPADDING", (0, 0), (-1, -1), 24),
        ("RIGHTPADDING", (0, 0), (-1, -1), 24),
    ]))
    story.append(cta_table)
    story.append(Spacer(1, 0.8 * cm))
    story.append(Paragraph(
        "© 2025 · Todos os direitos reservados · Portugal",
        s_page_num
    ))

    # ── Build ──────────────────────────────────────────────────────────────
    doc.build(story)
    return output_path


# ---------------------------------------------------------------------------
# Main
# ---------------------------------------------------------------------------
def main() -> None:
    parser = argparse.ArgumentParser(description="Generate PDF product")
    parser.add_argument(
        "--output",
        default="/opt/content-farm/products/7_refeicoes_rapidas.pdf",
        help="Output PDF path",
    )
    args = parser.parse_args()

    print(f"[generate_pdf] Generating PDF → {args.output}")
    try:
        out = build_pdf(args.output)
        size_kb = Path(out).stat().st_size // 1024
        print(f"[generate_pdf] Done. Size: {size_kb} KB → {out}")
    except ImportError as e:
        print(f"[generate_pdf] ERROR: {e}")
        raise


if __name__ == "__main__":
    main()
