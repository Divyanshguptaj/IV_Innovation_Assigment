import google.generativeai as genai
from app.config import settings

genai.configure(api_key=settings.GEMINI_API_KEY)

_model = genai.GenerativeModel("gemini-2.5-flash")

PROMPT_TEMPLATE = (
    "You are a professional product copywriter. "
    "Write exactly 2 concise, engaging marketing sentences for the following product. "
    "Focus on its key benefits and appeal to business buyers.\n\n"
    "Product Name: {name}\n"
    "Category: {category}\n\n"
    "Respond with only the 2 sentences, no headings or extra text."
)


async def generate_product_description(product_name: str, category: str) -> str:
    prompt = PROMPT_TEMPLATE.format(name=product_name, category=category)
    response = await _model.generate_content_async(prompt)
    return response.text.strip()
