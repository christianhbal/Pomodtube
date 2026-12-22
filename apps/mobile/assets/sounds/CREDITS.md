# Créditos de los sonidos ambientales

Los seis loops de `assets/sounds/` son grabaciones de campo reales publicadas bajo **Creative Commons 0 (CC0)** en Freesound. CC0 no exige atribución, pero se deja constancia de las fuentes. El antiguo "Ruido blanco" sintético se reemplazó por una fogata real.

| Archivo | Sonido | Fuente | Autor | Licencia |
| --- | --- | --- | --- | --- |
| `rain.mp3` | Lluvia | [Rain Falling On The Greenhouse](https://freesound.org/people/WhiteNoiseSleeper/sounds/725603/) | WhiteNoiseSleeper | CC0 |
| `heavy-rain.mp3` | Lluvia fuerte | [Heavy Rain Sound - Inu Etc.mp3](https://freesound.org/people/inuetc/sounds/507902/) | inuetc | CC0 |
| `storm.mp3` | Tormenta | [Heavy Rain, Distant Thunder](https://freesound.org/people/Kinoton/sounds/393560/) | Kinoton | CC0 |
| `wind.mp3` | Viento | [Wheat in the Wind](https://freesound.org/people/bdvictor/sounds/240914/) | bdvictor | CC0 |
| `ocean.mp3` | Olas | [Beach Waves 04.wav](https://freesound.org/people/DylanTheFish/sounds/463250/) | DylanTheFish | CC0 |
| `fireplace.mp3` | Fogata | [fire crackles](https://freesound.org/people/florianreichelt/sounds/563766/) | florianreichelt | CC0 |

Licencia CC0: https://creativecommons.org/publicdomain/zero/1.0/

Notas de las grabaciones originales:

- **Lluvia**: lluvia ligera/media sobre el techo de un invernadero; Zoom H1 con dos micrófonos Luhd.
- **Lluvia fuerte**: grabación de campo de lluvia densa.
- **Tormenta**: noche de tormenta en la ciudad; lluvia torrencial y truenos que ruedan, sin pájaros ni voces. A-B estéreo de 40 cm; DR-60D MkII con 2x Mk 012 omnidireccionales; el autor aplicó EQ para recuperar agudos.
- **Viento**: viento suave en un campo de trigo (Kentucky, EE. UU.), con pájaros ocasionales.
- **Olas**: olas de playa en St. George Island (Florida, EE. UU.); Tascam DR40.
- **Fogata**: chasquidos de leña y brasas.

## Procesamiento

Se partió de las previsualizaciones HQ de Freesound (~184 kbps), se decodificaron a WAV estéreo de 44,1 kHz y se procesaron con ffmpeg + Python/NumPy:

1. Recorte de un tramo limpio de cada grabación, sin voces ni eventos ajenos.
2. Filtro pasa-altos suave para quitar retumbe. Para que la mezcla no canse, se atenuaron los agudos del viento y de la lluvia fuerte, y se aplicó un pasa-bajos suave en viento, lluvia fuerte y fogata.
3. Loop sin costura con crossfade de potencia constante (4 s; 4,5 s en viento y olas) entre el final y el comienzo del tramo.
4. Nivel pensado para fondo: RMS entre -26,5 y -30 dBFS, techo de muestra en -4 a -4,5 dBFS y volúmenes iniciales bajos. Aun al 100 % la mezcla conserva aire y no satura.
5. Codificación MP3 estéreo **256 kbps** con cabecera gapless de LAME/Xing, para no sumar más pérdida sobre la fuente.

| Archivo | Inicio en la fuente | Largo del loop | Crossfade | Filtros | RMS resultante | Volumen inicial | Nivel efectivo inicial |
| --- | ---: | ---: | ---: | --- | ---: | ---: | ---: |
| `rain.mp3` | 60,0 s | 42,0 s | 4,0 s | pasa-altos 90 Hz; agudos -1 dB a 7 kHz | -26,5 dBFS | 40 % | -34,5 dBFS |
| `heavy-rain.mp3` | 4,0 s | 42,0 s | 4,0 s | pasa-altos 50 Hz; agudos -4 dB a 4,5 kHz; pasa-bajos 16 kHz | -27,0 dBFS | 34 % | -36,4 dBFS |
| `storm.mp3` | 76,0 s | 48,0 s | 4,0 s | pasa-altos 25 Hz; agudos -1,5 dB a 6 kHz | -27,0 dBFS | 34 % | -36,4 dBFS |
| `wind.mp3` | 45,0 s | 40,0 s | 4,5 s | pasa-altos 80 Hz; agudos -6,5 dB a 4 kHz; pasa-bajos 15 kHz | -27,5 dBFS | 32 % | -37,3 dBFS |
| `ocean.mp3` | 64,0 s | 44,0 s | 4,5 s | pasa-altos 30 Hz; agudos -1,5 dB a 6 kHz | -27,0 dBFS | 38 % | -35,4 dBFS |
| `fireplace.mp3` | 2,0 s | 38,0 s | 4,0 s | pasa-altos 45 Hz; agudos -2,5 dB a 5 kHz; pasa-bajos 16 kHz | -30,0 dBFS | 40 % | -38,0 dBFS |

Los loops fueron verificados sin silencios ni saltos en el empalme; la duración decodificada coincide exactamente con la longitud esperada (sin retardo de codificador MP3).
