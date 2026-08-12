FROM ubuntu@sha256:52df9b1ee71626e0088f7d400d5c6b5f7bb916f8f0c82b474289a4ece6cf3faf

ARG DEBIAN_FRONTEND=noninteractive
RUN apt-get update \
  && apt-get install -y --no-install-recommends \
    ffmpeg=7:6.1.1-3ubuntu5 \
    fonts-inter=4.0+ds-1 \
    fonts-ibm-plex=6.1.1-1 \
    fonts-noto-cjk=1:20230817+repack1-3 \
  && rm -rf /var/lib/apt/lists/*

COPY fonts.json /opt/scenesvg/fonts.json
WORKDIR /app
