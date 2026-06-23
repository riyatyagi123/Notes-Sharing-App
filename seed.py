import os
from datetime import datetime, timedelta, timezone
from app import create_app
from extensions import db
from app.models.user import User
from app.models.note import Note

def seed_db():
    app = create_app()
    
    with app.app_context():
        print("Cleaning up database...")
        db.drop_all()
        db.create_all()
        
        print("Creating demo user...")
        demo_user = User(
            name="Riya Kapoor",
            email="demo@quill.app"
        )
        demo_user.set_password("password123")
        db.session.add(demo_user)
        db.session.commit()
        
        user_id = demo_user.id
        print(f"Created demo user with ID: {user_id}")
        
        # Sample notes data (Artificial Intelligence & Gen AI themed)
        now = datetime.now(timezone.utc)
        
        notes_data = [
            {
                "title": "Mindful AI Development",
                "content": "Ensuring our generative AI models remain aligned with human values requires a clear, focused development framework. A calm coding environment helps when drafting system instructions and safety filters.",
                "created_at": now - timedelta(days=5),
                "is_favorite": True,
                "is_archived": False,
                "is_deleted": False
            },
            {
                "title": "Idea: GenAI Assistant for Quill",
                "content": "Adding an optional LLM-powered summarizer feature to Quill. The local web client can send note contents to a small quantized Llama model endpoint to generate quick structural summaries.",
                "created_at": now - timedelta(days=4),
                "is_favorite": False,
                "is_archived": False,
                "is_deleted": False
            },
            {
                "title": "AI Resources & Reading List",
                "content": "- Attention Is All You Need (Transformer Paper)\n- Llama 3 Configuration Guidelines\n- Hugging Face Transformers Library Documentation\n- LangChain / LlamaIndex core architecture manuals",
                "created_at": now - timedelta(days=3),
                "is_favorite": False,
                "is_archived": False,
                "is_deleted": False
            },
            {
                "title": "Agentic Workflows Note",
                "content": "Key components of agents:\n- Core controller (LLM reasoning loops)\n- Memory (short-term conversational memory & long-term vector database storage)\n- Tool usage (APIs, web search, code execution environments)",
                "created_at": now - timedelta(days=2, hours=4),
                "is_favorite": False,
                "is_archived": False,
                "is_deleted": False
            },
            {
                "title": "Top AI Textbooks to Study",
                "content": "1. Artificial Intelligence: A Modern Approach by Russell & Norvig\n2. Deep Learning by Goodfellow, Bengio, & Courville\n3. Reinforcement Learning by Sutton & Barto",
                "created_at": now - timedelta(days=2),
                "is_favorite": False,
                "is_archived": False,
                "is_deleted": False
            },
            {
                "title": "Python OpenAI API Snippet",
                "content": "import openai\n\nclient = openai.OpenAI()\nresponse = client.chat.completions.create(\n  model='gpt-4o',\n  messages=[{'role': 'user', 'content': 'Explain transformers in simple terms.'}]\n)\nprint(response.choices[0].message.content)",
                "created_at": now - timedelta(days=1),
                "is_favorite": False,
                "is_archived": False,
                "is_deleted": False
            },
            {
                "title": "AI Conferences to Attend",
                "content": "Places to submit papers and network:\n- NeurIPS (Neural Information Processing Systems)\n- ICML (International Conference on Machine Learning)\n- CVPR (Computer Vision and Pattern Recognition)",
                "created_at": now - timedelta(hours=18),
                "is_favorite": True,
                "is_archived": True,
                "is_deleted": False
            },
            {
                "title": "GenAI Product Check-in",
                "content": "Discussed deploying our local LLM pipeline. Agreed on using vLLM for high-throughput hosting. Riya to write the Docker integration configuration for serving the model endpoints.",
                "created_at": now - timedelta(hours=5),
                "is_favorite": False,
                "is_archived": True,
                "is_deleted": False
            },
            {
                "title": "Draft: Rule-based Chatbots",
                "content": "An old script using massive nested if-else structures to handle user queries. Scraping this rule-based approach entirely in favor of generative LLM APIs.",
                "created_at": now - timedelta(days=10),
                "is_favorite": False,
                "is_archived": False,
                "is_deleted": True
            },
            {
                "title": "Test prompt engineering note",
                "content": "System prompt: You are a helpful, minimalist coding assistant. Respond in clear, concise markdown blocks. Hello artificial intelligence!",
                "created_at": now - timedelta(days=12),
                "is_favorite": False,
                "is_archived": False,
                "is_deleted": True
            }
        ]
        
        print("Inserting notes...")
        for note_info in notes_data:
            note = Note(
                title=note_info["title"],
                content=note_info["content"],
                created_at=note_info["created_at"],
                updated_at=note_info["created_at"],
                is_favorite=note_info["is_favorite"],
                is_archived=note_info["is_archived"],
                is_deleted=note_info["is_deleted"],
                user_id=user_id
            )
            db.session.add(note)
            
        db.session.commit()
        print("Database seeded successfully with 10 AI-themed notes!")

if __name__ == '__main__':
    seed_db()
