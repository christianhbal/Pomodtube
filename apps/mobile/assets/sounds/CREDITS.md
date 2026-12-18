# Créditos de los sonidos ambientales

Los seis loops de `assets/sounds/` son grabaciones de campo reales publicadas bajo **Creative Commons 0 (CC0)** en Freesound. CC0 no exige atribución, pero se deja constancia de las fuentes. El antiguo "Ruido blanco" sintético se reemplazó por una fogata real.

| Archivo | Sonido | Fuente | Autor | Licencia |
| --- | --- | --- | --- | --- |
| `rain.mp3` | Lluvia | [Rain Falling On The Greenhouse](https://freesound.org/people/WhiteNoiseSleeper/sounds/725603/) | WhiteNoiseSleeper | CC0 |
| `heavy-rain.mp3` | Lluvia fuerte | [Heavy Rain Sound - Inu Etc.mp3](https://freesound.org/people/inuetc/sounds/507902/) | inuetc | CC0 |
| `storm.mp3` | Tormenta | [Rain and thunder in Thailand](https://freesound.org/people/felix.blume/sounds/447510/) | felix.blume | CC0 |
| `wind.mp3` | Viento | [Wheat in the Wind](https://freesound.org/people/bdvictor/sounds/240914/) | bdvictor | CC0 |
| `ocean.mp3` | Olas | [Beach Waves 04.wav](https://freesound.org/people/DylanTheFish/sounds/463250/) | DylanTheFish | CC0 |
| `fireplace.mp3` | Fogata | [fire crackles](https://freesound.org/people/florianreichelt/sounds/563766/) | florianreichelt | CC0 |

Licencia CC0: https://creativecommons.org/publicdomain/zero/1.0/

Notas de las grabaciones originales:

- **Lluvia**: lluvia ligera/media sobre el techo de un invernadero; Zoom H1 con dos micrófonos Luhd.
- **Lluvia fuerte**: grabación de campo de lluvia densa.
- **Tormenta**: pueblo de Ban Na Tin (Krabi, Tailandia); Schoeps CCM4x2 en ORTF con Cinela, Sound Devices 633, original a 96 kHz/24 bit.
- **Viento**: viento suave en un campo de trigo (Kentucky, EE. UU.), con pájaros ocasionales.
- **Olas**: olas de playa en St. George Island (Florida, EE. UU.); Tascam DR40.
- **Fogata**: chasquidos de leña y brasas.

## Procesamiento

Se partió de las previsualizaciones HQ de Freesound (~184 kbps), se decodificaron a WAV estéreo de 44,1 kHz y se procesaron con ffmpeg + Python/NumPy:

1. Recorte de un tramo limpio de cada grabación, sin voces ni eventos ajenos.
2. Filtro pasa-altos suave para quitar retumbe; en viento, corte de agudos para domar el roce seco del trigo. En lluvia fuerte, atenuación leve de agudos.
3. Loop sin costura con crossfade de potencia constante (4 s; 4,5 s en viento y olas) entre el final y el comienzo del tramo.
4. Normalización de nivel y control de picos (techo de muestra en -2,5 dBFS).
5. Codificación MP3 estéreo 192 kbps con cabecera gapless de LAME/Xing.

| Archivo | Inicio en la fuente | Largo del loop | Crossfade | Filtros | RMS resultante |
| --- | ---: | ---: | ---: | --- | ---: |
| `rain.mp3` | 60,0 s | 42,0 s | 4,0 s | pasa-altos 90 Hz | -24,2 dBFS |
| `heavy-rain.mp3` | 4,0 s | 42,0 s | 4,0 s | pasa-altos 50 Hz; agudos -1,5 dB a 6 kHz | -24,3 dBFS |
| `storm.mp3` | 560,0 s | 48,0 s | 4,0 s | pasa-altos 25 Hz | -24,2 dBFS |
| `wind.mp3` | 45,0 s | 40,0 s | 4,5 s | pasa-altos 80 Hz; agudos -5 dB a 4,2 kHz | -25,2 dBFS |
| `ocean.mp3` | 64,0 s | 44,0 s | 4,5 s | pasa-altos 30 Hz | -24,7 dBFS |
| `fireplace.mp3` | 2,0 s | 38,0 s | 4,0 s | pasa-altos 45 Hz | -27,9 dBFS |

Los loops fueron verificados sin silencios ni saltos en el empalme; la duración decodificada coincide exactamente con la longitud esperada (sin retardo de codificador MP3).
