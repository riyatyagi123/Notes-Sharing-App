FROM python:3.12-slim

# Set environment variables
ENV PYTHONDONTWRITEBYTECODE 1
ENV PYTHONUNBUFFERED 1
ENV FLASK_APP app.py

# Set working directory
WORKDIR /app

# Install system packages (useful for python libraries and PostgreSQL if used in prod)
RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    libpq-dev \
    && rm -rf /var/lib/apt/lists/*

# Install dependencies
COPY requirements.txt /app/
RUN pip install --no-cache-dir -r requirements.txt

# Copy project files
COPY . /app/

# Expose server port
EXPOSE 5000

# Run gunicorn
CMD ["gunicorn", "--config", "gunicorn.conf.py", "app:app"]
