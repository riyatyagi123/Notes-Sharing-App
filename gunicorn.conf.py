import multiprocessing

# Gunicorn configuration file
# Ref: https://docs.gunicorn.org/en/stable/configure.html

bind = "0.0.0.0:5000"

# Formula: cpu_cores * 2 + 1
workers = multiprocessing.cpu_count() * 2 + 1

# Threading configuration
threads = 4
worker_class = "gthread"

# Timeout parameters
timeout = 120
keepalive = 2

# Logging configurations
accesslog = "-"
errorlog = "-"
loglevel = "info"
