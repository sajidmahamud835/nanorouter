docker stop nanorouter
docker rm nanorouter
docker build -t nanorouter .
docker run -d --name nanorouter -p 20128:20128 --env-file .env -v nanorouter-data:/app/data nanorouter