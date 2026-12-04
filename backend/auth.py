import os
import httpx
import jwt
from fastapi import Depends, HTTPException
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials

SUPABASE_URL = os.environ.get('SUPABASE_URL', 'https://ivflfxkjtrbfentjlkrb.supabase.co')
SUPABASE_PUBLISHABLE_KEY = os.environ.get('SUPABASE_PUBLISHABLE_KEY')

security = HTTPBearer()

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    """Проверяем JWT-токен от Supabase и возвращаем user_id"""
    token = credentials.credentials
    
    try:
        # Получаем JWKS ключи от Supabase
        async with httpx.AsyncClient() as client:
            response = await client.get(f"{SUPABASE_URL}/auth/v1/jwks")
            response.raise_for_status()
            jwks = response.json()
        
        # Декодируем токен
        unverified_header = jwt.get_unverified_header(token)
        kid = unverified_header.get('kid')
        
        # Находим нужный ключ
        public_key = None
        for key in jwks.get('keys', []):
            if key.get('kid') == kid:
                public_key = jwt.algorithms.RSAAlgorithm.from_jwk(
                    '{"kty":"RSA","n":"' + key["n"] + '","e":"' + key["e"] + '"}'
                )
                break
        
        if not public_key:
            raise HTTPException(status_code=401, detail="Invalid token")
        
        # Декодируем и проверяем
        payload = jwt.decode(
            token,
            public_key,
            algorithms=["RS256"],
            audience="authenticated",
            issuer=SUPABASE_URL + "/auth/v1"
        )
        
        return {
            "user_id": payload.get("sub"),
            "email": payload.get("email")
        }
    
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")
    except Exception as e:
        raise HTTPException(status_code=401, detail=f"Auth error: {str(e)}")